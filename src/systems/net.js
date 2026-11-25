/**
 * Sistema de Red de Marea Cooperativa y Captura de Peces en el Aire o en Superficie
 */

export class NetSystem {
  constructor(world, storage, audioManager = null, onCatchCallback = null) {
    this.world = world;
    this.storage = storage;
    this.audioManager = audioManager;
    this.onCatch = onCatchCallback;
  }

  update(dt, boatUpgrades = {}) {
    const netEntities = this.world.query('NetTether');
    if (netEntities.length === 0) return;

    const netId = netEntities[0];
    const net = this.world.getComponent(netId, 'NetTether');

    // Posiciones de los dos botes
    const posA = this.world.getComponent(net.boatAId, 'Position');
    const posB = this.world.getComponent(net.boatBId, 'Position');
    const boatA = this.world.getComponent(net.boatAId, 'Boat');
    const boatB = this.world.getComponent(net.boatBId, 'Boat');

    if (!posA || !posB) return;

    // Popa de los botes donde se ancla la red
    const anchorAX = posA.x - Math.cos(boatA.angle) * 25;
    const anchorAY = posA.y - Math.sin(boatA.angle) * 25;
    const anchorBX = posB.x - Math.cos(boatB.angle) * 25;
    const anchorBY = posB.y - Math.sin(boatB.angle) * 25;

    const dist = Math.hypot(anchorBX - anchorAX, anchorBY - anchorAY);
    
    // Nivel de mejora de red
    const netUpgradeLevel = (boatUpgrades.net && boatUpgrades.net.level) || 1;
    const maxEffectiveDist = net.maxDistance + (netUpgradeLevel - 1) * 45;

    // Tensión de la red (0 = floja, 1 = máxima tensión, >1 = sobretensión que frena botes)
    net.tension = Math.min(1.2, dist / maxEffectiveDist);

    // Si los botes se alejan demasiado, la tensión elástica los atrae
    if (dist > maxEffectiveDist) {
      const pullForce = (dist - maxEffectiveDist) * 0.04;
      const nx = (anchorBX - anchorAX) / dist;
      const ny = (anchorBY - anchorAY) / dist;

      posA.x += nx * pullForce;
      posA.y += ny * pullForce;
      posB.x -= nx * pullForce;
      posB.y -= ny * pullForce;
    }

    // Inicializar o actualizar puntos de la red (Verlet simplificado tipo catenaria)
    const segments = net.segments;
    net.points = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const px = anchorAX + (anchorBX - anchorAX) * t;
      const py = anchorAY + (anchorBY - anchorAY) * t;
      // Curvatura combada por la resistencia del agua
      const sag = Math.sin(t * Math.PI) * (18 + (1.0 - net.tension) * 24);
      // Vector perpendicular para el arqueo
      const perpX = -(anchorBY - anchorAY) / (dist || 1);
      const perpY = (anchorBX - anchorAX) / (dist || 1);

      net.points.push({
        x: px + perpX * sag,
        y: py + perpY * sag
      });
    }

    // Comprobar captura de peces por la red o por el bote (en el aire)
    this.checkFishCaptures(anchorAX, anchorAY, anchorBX, anchorBY, net.points, boatUpgrades);
  }

  checkFishCaptures(p1x, p1y, p2x, p2y, netPoints, boatUpgrades) {
    const fishEntities = this.world.query('Fish', 'Position');
    const hookLevel = (boatUpgrades.hook && boatUpgrades.hook.level) || 1;
    const hookAttractionRadius = 38 + (hookLevel - 1) * 12;

    const boatEntities = this.world.query('Boat', 'Position');

    for (const fId of fishEntities) {
      const fish = this.world.getComponent(fId, 'Fish');
      const fPos = this.world.getComponent(fId, 'Position');

      let caught = false;
      let caughtInAir = false;
      let caughtByPlayer = 3; // 3 = red cooperativa

      // 1. Captura en el aire cerca de un bote (salto acrobático atrapado con destreza)
      if (fish.inAir && fish.airHeight > 10) {
        for (const bId of boatEntities) {
          const bPos = this.world.getComponent(bId, 'Position');
          const bBoat = this.world.getComponent(bId, 'Boat');
          const d = Math.hypot(fPos.x - bPos.x, fPos.y - bPos.y);

          if (d < hookAttractionRadius) {
            caught = true;
            caughtInAir = true;
            caughtByPlayer = bBoat.playerId;
            break;
          }
        }
      }

      // 2. Captura con la Red de Marea (barrido de la red)
      if (!caught && netPoints.length > 2) {
        for (let i = 0; i < netPoints.length - 1; i++) {
          const pA = netPoints[i];
          const pB = netPoints[i + 1];
          const distToSegment = this.distToSegment(fPos, pA, pB);

          if (distToSegment < 22) {
            caught = true;
            caughtInAir = fish.inAir;
            caughtByPlayer = 3;
            break;
          }
        }
      }

      if (caught) {
        // Multiplicador de valor si se capturó en el aire
        const finalValue = caughtInAir ? Math.round(fish.valueGold * 1.5) : fish.valueGold;

        // Registrar en almacenamiento SQLite / LocalStorage
        this.storage.recordCatch(
          { id: fish.speciesId, name: fish.speciesName, tier: fish.tier },
          fish.weightKg,
          finalValue,
          caughtInAir,
          caughtByPlayer
        );

        if (this.audioManager) {
          if (caughtInAir) {
            this.audioManager.playAirCatchFanfare();
          } else {
            this.audioManager.playCatch();
          }
        }

        if (this.onCatch) {
          this.onCatch({
            speciesId: fish.speciesId,
            speciesName: fish.speciesName,
            tier: fish.tier,
            weightKg: fish.weightKg,
            valueGold: finalValue,
            caughtInAir,
            caughtByPlayer,
            x: fPos.x,
            y: fPos.y
          });
        }

        // Eliminar entidad capturada y generar salpicaduras
        this.world.removeEntity(fId);
      }
    }
  }

  distToSegment(p, v, w) {
    const l2 = (w.x - v.x) ** 2 + (w.y - v.y) ** 2;
    if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y);
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (v.x + t * (w.x - v.x)), p.y - (v.y + t * (w.y - v.y)));
  }
}
