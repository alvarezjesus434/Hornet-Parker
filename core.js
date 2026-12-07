/* Shared business logic. No DOM, network, or third-party dependencies. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ParkingCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  function minutes(time) {
    if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      throw new Error('Enter a valid time.');
    }
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
  }

  class Building {
    constructor(id, name, x, y) { Object.assign(this, { id, name, x, y }); }
  }

  class ParkingArea {
    constructor(id, name, x, y) { Object.assign(this, { id, name, x, y }); }
  }

  class ClassSession {
    constructor({ id, courseName, day, startTime, endTime, buildingId }) {
      Object.assign(this, { id, courseName: typeof courseName === 'string' ? courseName.trim() : '', day, startTime, endTime, buildingId });
    }
  }

  class Schedule {
    constructor(buildingIds, sessions = []) {
      this.buildingIds = new Set(buildingIds);
      this.sessions = [];
      for (const session of sessions) this.addClass(session);
    }

    validate(session, ignoreId) {
      if (!session || typeof session !== 'object') throw new Error('Invalid class data.');
      if (typeof session.id !== 'string' || !session.id || session.id.length > 100) throw new Error('Invalid class ID.');
      if (typeof session.courseName !== 'string' || !session.courseName.trim() || session.courseName.trim().length > 60) {
        throw new Error('Enter a course name of 1–60 characters.');
      }
      if (!DAYS.includes(session.day)) throw new Error('Choose a valid day.');
      if (!this.buildingIds.has(session.buildingId)) throw new Error('Choose a listed building.');
      const start = minutes(session.startTime), end = minutes(session.endTime);
      if (start >= end) throw new Error('The class must end after it starts on the same day.');
      for (const existing of this.sessions) {
        if (existing.id === ignoreId) continue;
        if (existing.id === session.id) throw new Error('Duplicate class ID.');
        if (existing.day === session.day && start < minutes(existing.endTime) && end > minutes(existing.startTime)) {
          throw new Error(`This time overlaps ${existing.courseName} on ${existing.day}.`);
        }
      }
    }

    addClass(data) {
      const session = new ClassSession(data);
      this.validate(session);
      this.sessions.push(session);
      return session;
    }

    updateClass(data) {
      const index = this.sessions.findIndex(item => item.id === data.id);
      if (index < 0) throw new Error('That class no longer exists.');
      const session = new ClassSession(data);
      this.validate(session, session.id);
      this.sessions[index] = session;
    }

    removeClass(id) { this.sessions = this.sessions.filter(session => session.id !== id); }

    getClassesForDay(day) {
      return this.sessions.filter(session => session.day === day)
        .sort((a, b) => minutes(a.startTime) - minutes(b.startTime) || a.id.localeCompare(b.id));
    }

    toJSON() { return { version: 1, sessions: this.sessions }; }
  }

  class WalkingRouteService {
    constructor(nodes, edges) {
      this.nodes = new Map(nodes.map(node => [node.id, node]));
      if (this.nodes.size !== nodes.length) throw new Error('Duplicate map node.');
      this.graph = new Map(nodes.map(node => [node.id, []]));
      for (const [from, to, meters] of edges) {
        if (!this.graph.has(from) || !this.graph.has(to) || !Number.isFinite(meters) || meters <= 0) {
          throw new Error('Map paths require known endpoints and a positive distance.');
        }
        // Each sample path is walkable in both directions.
        this.graph.get(from).push({ to, meters });
        this.graph.get(to).push({ to: from, meters });
      }
    }

    getWalkingRoute(from, to) {
      if (!this.nodes.has(from) || !this.nodes.has(to)) throw new Error('Unknown route endpoint.');
      const distances = new Map([[from, 0]]), previous = new Map(), unvisited = new Set(this.nodes.keys());
      while (unvisited.size) {
        let current = null, best = Infinity;
        for (const id of unvisited) {
          const distance = distances.get(id) ?? Infinity;
          if (distance < best) { current = id; best = distance; }
        }
        if (current === null) break;
        if (current === to) {
          const path = [to];
          while (path[0] !== from) path.unshift(previous.get(path[0]));
          return { distance: best, path };
        }
        unvisited.delete(current);
        for (const edge of this.graph.get(current)) {
          if (!unvisited.has(edge.to)) continue;
          const next = best + edge.meters;
          if (next < (distances.get(edge.to) ?? Infinity)) {
            distances.set(edge.to, next); previous.set(edge.to, current);
          }
        }
      }
      return null;
    }

    getWalkingDistance(from, to) { return this.getWalkingRoute(from, to)?.distance ?? Infinity; }
  }

  class ParkingRecommendation {
    constructor(parkingArea, outbound, inbound) {
      Object.assign(this, { parkingArea, outbound, inbound, rank: 0 });
      this.distanceToFirstClass = outbound.distance;
      this.distanceFromLastClass = inbound.distance;
      this.totalDistance = this.calculateTotalDistance();
    }
    calculateTotalDistance() { return this.distanceToFirstClass + this.distanceFromLastClass; }
  }

  class ParkingPlanner {
    constructor(parkingAreas, routeService) { Object.assign(this, { parkingAreas, routeService }); }
    recommendParking(schedule, day) {
      const classes = schedule.getClassesForDay(day);
      if (!classes.length) return [];
      const first = classes[0], last = classes[classes.length - 1];
      const recommendations = [];
      for (const area of this.parkingAreas) {
        const outbound = this.routeService.getWalkingRoute(area.id, first.buildingId);
        const inbound = this.routeService.getWalkingRoute(last.buildingId, area.id);
        if (outbound && inbound) recommendations.push(new ParkingRecommendation(area, outbound, inbound));
      }
      recommendations.sort((a, b) => a.totalDistance - b.totalDistance || a.parkingArea.name.localeCompare(b.parkingArea.name));
      let rank = 0, lastDistance = null;
      recommendations.forEach((recommendation, index) => {
        if (recommendation.totalDistance !== lastDistance) rank = index + 1;
        recommendation.rank = rank;
        lastDistance = recommendation.totalDistance;
      });
      return recommendations;
    }
  }

  function parseSchedule(raw, buildingIds) {
    const data = JSON.parse(raw);
    if (!data || data.version !== 1 || !Array.isArray(data.sessions) || data.sessions.length > 200) {
      throw new Error('Use a version 1 schedule export with at most 200 classes.');
    }
    return new Schedule(buildingIds, data.sessions);
  }

  return { DAYS, minutes, Building, ParkingArea, ClassSession, Schedule, WalkingRouteService, ParkingRecommendation, ParkingPlanner, parseSchedule };
});
