/**
 * Mundo ECS ligero y reactivo para Reel Rumble
 */

export class World {
  constructor() {
    this.nextEntityId = 1;
    this.entities = new Set();
    this.components = new Map(); // componentName -> Map(entityId -> componentData)
    this.systems = [];
  }

  createEntity() {
    const id = this.nextEntityId++;
    this.entities.add(id);
    return id;
  }

  removeEntity(entityId) {
    this.entities.delete(entityId);
    for (const componentMap of this.components.values()) {
      componentMap.delete(entityId);
    }
  }

  addComponent(entityId, name, data) {
    if (!this.components.has(name)) {
      this.components.set(name, new Map());
    }
    this.components.get(name).set(entityId, data);
  }

  getComponent(entityId, name) {
    const compMap = this.components.get(name);
    return compMap ? compMap.get(entityId) : null;
  }

  hasComponent(entityId, name) {
    const compMap = this.components.get(name);
    return compMap ? compMap.has(entityId) : false;
  }

  query(...componentNames) {
    const result = [];
    for (const entityId of this.entities) {
      let match = true;
      for (const name of componentNames) {
        if (!this.hasComponent(entityId, name)) {
          match = false;
          break;
        }
      }
      if (match) {
        result.push(entityId);
      }
    }
    return result;
  }

  clear() {
    this.entities.clear();
    this.components.clear();
    this.nextEntityId = 1;
  }
}
