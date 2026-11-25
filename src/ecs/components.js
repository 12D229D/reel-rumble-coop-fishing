/**
 * Componentes del ECS para Reel Rumble
 */

export const Components = {
  Position: (x = 0, y = 0) => ({ x, y }),
  
  Velocity: (vx = 0, vy = 0) => ({ vx, vy }),
  
  Boat: (playerId = 1, isBot = false, color = '#ff922b') => ({
    playerId,
    isBot,
    color,
    angle: 0,
    angularVelocity: 0,
    speed: 0,
    maxSpeed: 4.8,
    acceleration: 0.18,
    turnRate: 0.055,
    drag: 0.965,
    reboundFactor: 0.65,
    length: 50,
    width: 24,
    hornCooldown: 0,
    turboBoost: 1.0
  }),
  
  Fish: (species) => ({
    speciesId: species.id,
    speciesName: species.name,
    tier: species.tier,
    weightKg: parseFloat((species.weightMin + Math.random() * (species.weightMax - species.weightMin)).toFixed(2)),
    valueGold: Math.round(species.pricePerKg * (species.weightMin + Math.random() * (species.weightMax - species.weightMin))),
    color: species.color,
    secondaryColor: species.secondaryColor,
    baseSpeed: species.speed * (0.85 + Math.random() * 0.3),
    jumpChance: species.jumpChance,
    // Estado de salto vertical (parábola 3D proyectada en 2D)
    inAir: false,
    airHeight: 0,
    verticalVelocity: 0,
    gravity: 0.22,
    angle: Math.random() * Math.PI * 2,
    wiggleTimer: Math.random() * 10
  }),
  
  NetTether: (boatAId, boatBId) => ({
    boatAId,
    boatBId,
    maxDistance: 320,
    minDistance: 45,
    segments: 14,
    points: [], // puntos simulados verlet
    tension: 0,
    active: true,
    capacityKgs: 500
  }),
  
  Collider: (radius = 20, type = 'circle') => ({
    radius,
    type,
    colliding: false
  }),
  
  Particle: (lifetime = 1.0, color = '#ffffff', size = 4) => ({
    lifetime,
    maxLifetime: lifetime,
    color,
    size,
    alpha: 1.0
  })
};
