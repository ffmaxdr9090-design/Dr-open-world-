import { useEffect, useRef } from 'react';
import type { MinimapEntity } from '../game/types';
import {
  AIRPORT_BOUNDS,
  ISLAND_CENTER_X,
  ISLAND_CENTER_Z,
  ISLAND_CITY_HALF,
  OUTER_ISLAND_PIERS,
  OUTER_ISLANDS,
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
  compact?: boolean;
}

export function RadarMinimap({
  playerX,
  playerZ,
  playerRotY,
  entities,
  wantedLevel,
  compact = false,
}: RadarMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const size = compact ? 104 : 148;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const half = size * 0.5;
    const scale = compact ? 0.52 : 0.72; // pixels per world meter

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

    // Surrounding tropical islands
    for (const isl of OUTER_ISLANDS) {
      const ix = toRadarX(isl.x);
      const iz = toRadarY(isl.z);
      const rPx = isl.radius * scale;
      if (Math.hypot(ix, iz) > half + rPx + 12) continue;

      ctx.fillStyle = '#b69b6c';
      ctx.beginPath();
      ctx.arc(ix, iz, (isl.radius + 5) * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1b3b2b';
      ctx.beginPath();
      ctx.arc(ix, iz, rPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#25523b';
      ctx.beginPath();
      ctx.arc(ix, iz, rPx * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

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

    // Green residential yards, Midtown Park & Vice School blocks (5x5 grid)
    ctx.fillStyle = '#1b3b2b';
    const blockStarts = [-176, -104, -32, 40, 112];
    for (let xi = 0; xi < 5; xi++) {
      for (let zi = 0; zi < 5; zi++) {
        if (xi === 1 && zi >= 1 && zi <= 3) continue; // downtown skyline blocks
        if (xi === 3 && zi === 1) continue; // high-rise corner
        ctx.fillRect(toRadarX(blockStarts[xi]), toRadarY(blockStarts[zi]), 40 * scale, 40 * scale);
      }
    }

    // Wooden marina & outer island piers
    ctx.fillStyle = '#8b5e3c';
    for (const p of [...PIERS, ...OUTER_ISLAND_PIERS]) {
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
    ctx.fillRect(
      toRadarX(AIRPORT_BOUNDS.runwayX - 8),
      toRadarY(AIRPORT_BOUNDS.minZ + 12),
      16 * scale,
      (AIRPORT_BOUNDS.maxZ - AIRPORT_BOUNDS.minZ - 24) * scale,
    );
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(toRadarX(AIRPORT_BOUNDS.runwayX), toRadarY(AIRPORT_BOUNDS.minZ + 16));
    ctx.lineTo(toRadarX(AIRPORT_BOUNDS.runwayX), toRadarY(AIRPORT_BOUNDS.maxZ - 16));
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
    ctx.fillRect(
      toRadarX(AIRPORT_BOUNDS.terminalX),
      toRadarY(-48) - 4.5,
      toRadarX(-192) - toRadarX(AIRPORT_BOUNDS.terminalX),
      9,
    );
    ctx.fillRect(
      toRadarX(AIRPORT_BOUNDS.terminalX),
      toRadarY(24) - 4.5,
      toRadarX(-192) - toRadarX(AIRPORT_BOUNDS.terminalX),
      9,
    );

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

    // Entities (traffic, police, boats, large ships, ufo, heli, drops, jobs, collectibles, missions, waypoints)
    for (const ent of entities) {
      let ex = toRadarX(ent.x);
      let ey = toRadarY(ent.z);
      const distPx = Math.hypot(ex, ey);
      const alwaysShowOnEdge =
        ent.kind === 'job_target' ||
        ent.kind === 'drop' ||
        ent.kind === 'waypoint' ||
        ent.kind === 'monster' ||
        ent.kind === 'gang_heli' ||
        ent.kind === 'sky_planet' ||
        ent.kind === 'abductor';

      if (alwaysShowOnEdge && distPx > half - 7) {
        const clampRatio = (half - 7) / distPx;
        ex *= clampRatio;
        ey *= clampRatio;
      } else if (distPx > half + (ent.kind === 'ship' || ent.kind === 'plane' || ent.kind === 'ufo' ? 28 : 12)) {
        continue;
      }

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
      } else if (ent.kind === 'valentine') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI - playerRotY);
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#fbcfe8';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(0, 4.5);
        ctx.bezierCurveTo(-5.5, 1.5, -5.5, -4, -2.5, -4);
        ctx.bezierCurveTo(-0.8, -4, 0, -2.2, 0, -2.2);
        ctx.bezierCurveTo(0, -2.2, 0.8, -4, 2.5, -4);
        ctx.bezierCurveTo(5.5, -4, 5.5, 1.5, 0, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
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
      } else if (ent.kind === 'sky_planet') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.strokeStyle = '#f59e0b';
        ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (ent.kind === 'abductor') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = '#f97316';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (ent.kind === 'ufo') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = '#4ade80';
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (ent.kind === 'heli') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-5, -5);
        ctx.lineTo(5, 5);
        ctx.moveTo(5, -5);
        ctx.lineTo(-5, 5);
        ctx.stroke();
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (ent.kind === 'drop') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = '#fb923c';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, -5.5);
        ctx.lineTo(5.5, 0);
        ctx.lineTo(0, 5.5);
        ctx.lineTo(-5.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (ent.kind === 'showroom') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI - playerRotY);
        ctx.fillStyle = '#0f766e';
        ctx.strokeStyle = '#5eead4';
        ctx.lineWidth = 1.4;
        ctx.fillRect(-6, -6, 12, 12);
        ctx.strokeRect(-6, -6, 12, 12);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 7.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CR', 0, 0.5);
        ctx.restore();
      } else if (ent.kind === 'job_npc') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI - playerRotY);
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 8.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, 0.5);
        ctx.restore();
      } else if (ent.kind === 'job_target') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = '#10b981';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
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
      } else if (ent.kind === 'gang_ally') {
        ctx.fillStyle = '#22d3ee';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (ent.kind === 'gang_enemy') {
        ctx.fillStyle = ent.gangColor ?? '#ef4444';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(ex, ey - 4.2);
        ctx.lineTo(ex + 4.2, ey);
        ctx.lineTo(ex, ey + 4.2);
        ctx.lineTo(ex - 4.2, ey);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (ent.kind === 'school') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI - playerRotY);
        ctx.fillStyle = '#d97706';
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-5.5, -5.5, 11, 11);
        ctx.strokeRect(-5.5, -5.5, 11, 11);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('S', 0, 0.5);
        ctx.restore();
      } else if (ent.kind === 'monster') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('M', 0, 0.5);
        ctx.restore();
      } else if (ent.kind === 'gang_heli') {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.strokeStyle = ent.gangColor ?? '#ef4444';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-5.5, -5.5);
        ctx.lineTo(5.5, 5.5);
        ctx.moveTo(5.5, -5.5);
        ctx.lineTo(-5.5, 5.5);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (ent.kind === 'witness') {
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(ex, ey, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (ent.kind === 'tank') {
        ctx.fillStyle = '#65a30d';
        ctx.strokeStyle = '#ecfccb';
        ctx.lineWidth = 1.1;
        ctx.fillRect(ex - 3.6, ey - 3.6, 7.2, 7.2);
        ctx.strokeRect(ex - 3.6, ey - 3.6, 7.2, 7.2);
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
  }, [playerX, playerZ, playerRotY, entities, wantedLevel, size, compact]);

  return (
    <div
      className={`relative rounded-lg overflow-hidden border border-white/15 bg-slate-950 shadow-lg shrink-0 ${
        compact ? 'w-[104px] h-[104px]' : 'w-[148px] h-[148px]'
      }`}
    >
      <canvas ref={canvasRef} width={size} height={size} className="block w-full h-full" />
      <div className="pointer-events-none absolute bottom-1 right-1.5 text-[10px] font-mono-num text-slate-300/80">
        N
      </div>
    </div>
  );
}
