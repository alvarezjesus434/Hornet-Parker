/*
 * DEMONSTRATION DATA ONLY.
 * Building / structure names appear on Sacramento State campus maps.
 * All x/y positions, connecting paths, and distances below are invented for
 * software demonstrations. They are NOT measured CSUS routes or navigation.
 * x/y are SVG drawing coordinates, NOT latitude/longitude.
 * Replace this graph with measured, verified paths before real-world use.
 */
(function (root) {
  'use strict';
  const { Building, ParkingArea } = root.ParkingCore;
  const buildings = [
    new Building('mendocino', 'Mendocino Hall', 400, 120),
    new Building('sequoia', 'Sequoia Hall', 700, 240),
    new Building('library', 'Library', 400, 350),
    new Building('union', 'University Union', 700, 440),
    new Building('tahoe', 'Tahoe Hall', 150, 480),
    new Building('riverside', 'Riverside Hall', 700, 620)
  ];
  const parkingAreas = [
    new ParkingArea('ps1', 'Parking Structure 1', 130, 180),
    new ParkingArea('ps2', 'Parking Structure 2', 900, 520),
    new ParkingArea('ps3', 'Parking Structure 3', 350, 690)
  ];
  const junctions = [
    { id: 'north', name: 'North junction', x: 400, y: 240 },
    { id: 'west', name: 'West junction', x: 200, y: 350 },
    { id: 'east', name: 'East junction', x: 550, y: 350 },
    { id: 'south', name: 'South junction', x: 400, y: 520 },
    { id: 'southeast', name: 'Southeast junction', x: 700, y: 520 }
  ];
  // [fromNodeId, toNodeId, sample walking meters], bidirectional.
  const edges = [
    ['ps1', 'west', 190], ['ps1', 'north', 260],
    ['north', 'mendocino', 110], ['north', 'sequoia', 240],
    ['north', 'library', 120], ['west', 'library', 180],
    ['west', 'tahoe', 140], ['library', 'east', 120],
    ['library', 'south', 170], ['east', 'sequoia', 150],
    ['east', 'union', 170], ['south', 'tahoe', 220],
    ['south', 'southeast', 230], ['south', 'ps3', 170],
    ['southeast', 'union', 80], ['southeast', 'riverside', 110],
    ['southeast', 'ps2', 190], ['ps3', 'riverside', 320]
  ];
  root.CampusData = { buildings, parkingAreas, junctions, edges, nodes: [...buildings, ...parkingAreas, ...junctions] };
})(typeof globalThis !== 'undefined' ? globalThis : this);
