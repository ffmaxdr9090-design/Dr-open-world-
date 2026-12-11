import { useEffect, useRef } from 'react';
import type { MinimapEntity } from '../game/types';
import {
  AIRPORT_BOUNDS,
  ISLAND_CENTER_X,
  ISLAND_CENTER_Z,
  ISLAND_CITY_HALF,
  PIERS,
  PLAYER_HOME_POS,
  ROAD_XS,
  ROAD_ZS,
} from '../game/world';

interface RadarMinimapProps {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  entities: MinimapEntity[];
  wantedLevel: number;
}

export function RadarMinimap({
  playerX,
  playerZ,
  playerRotY,
  entities,
  wantedLevel,
}: RadarMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 148;
    const half = size * 0.5;
    const scale = 0.72; // pixels per world meter

    ctx.clearRect(0, 0, size, size);

    // Surrounding ocean base on all 4 sides
    ctx.fillStyle = '#0e4f66';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);
    // Rotate radar so player's forward heading points UP
    ctx.rotate(playerRotY - Math.PI);

    const toRadarX = (wx: number) => (wx - playerX) * scale;
    const toRadarY = (wz: number) => (wz - playerZ) * scale;

    // Sandy beach perimeter ring around the city island
    const beachHalf = (ISLAND_CITY_HALF + 9) * scale;
    const cx = toRadarX(ISLAND_CENTER_X);
    const cz = toRadarY(ISLAND_CENTER_Z);
    ctx.fillStyle = '#b69b6c';
    ctx.fillRect(cx - beachHalf, cz - beachHalf, beachHalf * 2, beachHalf * 2);

    // City landmass pad
    const cityHalf = ISLAND_CITY_HALF * scale;
    const cityLeft = cx - cityHalf;
    const cityTop = cz - cityHalf;
    const citySpan = cityHalf * 2;
    ctx.fillStyle = '#131a29';
    ctx.fillRect(cityLeft, cityTop, citySpan, citySpan);

    // Green residential yards & Midtown Park blocks
    ctx.fillStyle = '#1b3b2b';
    const blockStarts = [-104, -32, 40];
    for (let xi = 0; xi < 3; xi++) {
      for (let zi = 0; zi < 3; zi++) {
        if (xi === 0 && zi < 2) continue; // downtown skyline blocks
        ctx.fillRect(toRadarX(blockStarts[xi]), toRadarY(blockStarts[zi]), 40 * scale, 40 * scale);
      }
    }

    // Wooden marina piers
    ctx.fillStyle = '#8b5e3c';
    for (const p of PIERS) {
      ctx.fillRect(
        toRadarX(p.x - p.halfW),
        toRadarY(p.z - p.halfD),
        p.halfW * 2 * scale,
        p.halfD * 2 * scale,
      );
    }

    // West Coast Airport Tarmac & Runway Strip
    const apLeft = toRadarX(AIRPORT_BOUNDS.minX);
    const apTop = toRadarY(AIRPORT_BOUNDS.minZ);
    const apW = (AIRPORT_BOUNDS.maxX - AIRPORT_BOUNDS.minX) * scale;
    const apD = (AIRPORT_BOUNDS.maxZ - AIRPORT_BOUNDS.minZ) * scale;
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(apLeft, apTop, apW, apD);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(toRadarX(AIRPORT_BOUNDS.runwayX - 8), toRadarY(-112), 16 * scale, 210 * scale);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(toRadarX(AIRPORT_BOUNDS.runwayX), toRadarY(-108));
    ctx.lineTo(toRadarX(AIRPORT_BOUNDS.runwayX), toRadarY(96));
    ctx.stroke();
    ctx.setLineDash([]);

    // Roads clipped inside the city island
    ctx.fillStyle = '#2a3346';
    for (const rx of ROAD_XS) {
      ctx.fillRect(toRadarX(rx) - 6.5, cityTop, 13, citySpan);
    }
    for (const rz of ROAD_ZS) {
      ctx.fillRect(cityLeft, toRadarY(rz) - 6.5, citySpan, 13);
    }
    // Airport connector avenues
    ctx.fillRect(toRadarX(AIRPORT_BOUNDS.terminalX), toRadarY(-48) - 4.5, toRadarX(-120) - toRadarX(AIRPORT_BOUNDS.terminalX), 9);
    ctx.fillRect(toRadarX(AIRPORT_BOUNDS.terminalX), toRadarY(24) - 4.5, toRadarX(-120) - toRadarX(AIRPORT_BOUNDS.terminalX), 9);

    // Player Home Villa marker
    const hx = toRadarX(PLAYER_HOME_POS.houseX);
    const hz = toRadarY(PLAYER_HOME_POS.houseZ);
    if (Math.hypot(hx, hz) <= half + 14) {
      ctx.save();
      ctx.translate(hx, hz);
      ctx.rotate(Math.PI - playerRotY);
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(5.5, -1);
      ctx.lineTo(4, -1);
      ctx.lineTo(4, 5);
      ctx.lineTo(-4, 5);
      ctx.lineTo(-4, -1);
      ctx.lineTo(-5.5, -1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Entities (traffic, police, boats, large ships, collectibles, missions, waypoints)
    for (const ent of entities) {
      const ex = toRadarX(ent.x);
      const ey = toRadarY(ent.z);
      if (Math.hypot(ex, ey) > half + (ent.kind === 'ship' || ent.kind === 'plane' ? 28 : 12)) continue;

      if (ent.kind === 'collectible') {
        ctx.fillStyle = '#34d399';
        ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
      } else if (ent.kind === 'police_station') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI - playerRotY);
        ctx.fillStyle = '#1d4ed8';
        ctx.strokeStyle = '#93c5fd';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-5.5, -5.5, 11, 11);
        ctx.strokeRect(-5.5, -5.5, 11, 11);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('P', 0, 0.5);
        ctx.restore();
      } else if (ent.kind === 'airport') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI - playerRotY);
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-6, -6, 12, 12);
        ctx.strokeRect(-6, -6, 12, 12);
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('A', 0, 0.5);
        ctx.restore();
      } else if (ent.kind === 'shop') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI - playerRotY);
        ctx.fillStyle = '#059669';
        ctx.strokeStyle = '#a7f3d0';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-5, -5, 10, 10);
        ctx.strokeRect(-5, -5, 10, 10);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 0.5);
        ctx.restore();
      } else if (ent.kind === 'christmas') {
        ctx.fillStyle = '#10b981';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ex, ey - 4.5);
        ctx.lineTo(ex + 3.8, ey + 3.5);
        ctx.lineTo(ex - 3.8, ey + 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (ent.kind === 'lift') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI - playerRotY);
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1;
        ctx.fillRect(-4.5, -4.5, 9, 9);
        ctx.strokeRect(-4.5, -4.5, 9, 9);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 7px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('L', 0, 0.5);
        ctx.restore();
      } else if (ent.kind === 'music') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI - playerRotY);
        ctx.fillStyle = '#db2777';
        ctx.strokeStyle = '#fbcfe8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('♪', 0, 0.5);
        ctx.restore();
      } else if (ent.kind === 'mission') {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(ex, ey, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'waypoint') {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(ex, ey, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (ent.kind === 'plane') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI - ent.rotY);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(1.3, -1.5);
        ctx.lineTo(6.2, 1.5);
        ctx.lineTo(6.2, 2.8);
        ctx.lineTo(1.2, 1.4);
        ctx.lineTo(1.1, 4.4);
        ctx.lineTo(2.8, 5.6);
        ctx.lineTo(-2.8, 5.6);
        ctx.lineTo(-1.1, 4.4);
        ctx.lineTo(-1.2, 1.4);
        ctx.lineTo(-6.2, 2.8);
        ctx.lineTo(-6.2, 1.5);
        ctx.lineTo(-1.3, -1.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (ent.kind === 'ship') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI - ent.rotY);
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(3.4, -3);
        ctx.lineTo(3.4, 7);
        ctx.lineTo(-3.4, 7);
        ctx.lineTo(-3.4, -3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (ent.kind === 'boat') {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'police') {
        ctx.fillStyle = ent.isChasing ? '#ef4444' : '#60a5fa';
        ctx.beginPath();
        ctx.arc(ex, ey, ent.isChasing ? 3.5 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(ex - 2, ey - 2, 4, 4);
      }
    }

    ctx.restore();

    // Player heading chevron at center
    ctx.save();
    ctx.translate(half, half);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Wanted border frame
    if (wantedLevel > 0) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
    }
  }, [playerX, playerZ, playerRotY, entities, wantedLevel]);

  return (
    <div className="relative w-[148px] h-[148px] rounded-lg overflow-hidden border border-white/15 bg-slate-950 shadow-lg shrink-0">
      <canvas ref={canvasRef} width={148} height={148} className="block w-full h-full" />
      <div className="pointer-events-none absolute bottom-1 right-1.5 text-[10px] font-mono-num text-slate-300/80">
        N
      </div>
    </div>
  );
}
