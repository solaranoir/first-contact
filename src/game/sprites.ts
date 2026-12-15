import Phaser from 'phaser';
import type { Appearance, PennantColor } from '../domain/index.ts';

const OUTFIT_HEX: Record<Appearance['outfit'], string> = {
  rust: '#AD5035',
  sage: '#6E856B',
  orbit: '#4B6F7A',
};

const PENNANT_HEX: Record<PennantColor, string> = {
  rust: '#AD5035',
  sage: '#929F87',
  gold: '#D6A050',
};

function makeCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): void {
  if (scene.textures.exists(key)) {
    scene.textures.remove(key);
  }
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, width, height);
  draw(ctx);
  tex.refresh();
}

export function ensurePlayerTexture(scene: Phaser.Scene, appearance: Appearance): string {
  const key = `player-${appearance.outfit}-${appearance.hatBadge}`;
  if (scene.textures.exists(key)) return key;

  const jacket = OUTFIT_HEX[appearance.outfit];

  makeCanvasTexture(scene, key, 40, 48, (ctx) => {
    // Ground contact shadow
    ctx.fillStyle = 'rgba(25, 42, 50, 0.34)';
    ctx.beginPath();
    ctx.ellipse(20, 44, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots
    ctx.fillStyle = '#3B231A';
    ctx.fillRect(13, 36, 5, 8);
    ctx.fillRect(22, 36, 5, 8);

    // Trousers
    ctx.fillStyle = '#1F343D';
    ctx.fillRect(13, 29, 5, 8);
    ctx.fillRect(22, 29, 5, 8);

    // Utility backpack peeking behind right shoulder
    ctx.fillStyle = '#56777E';
    ctx.strokeStyle = '#192A32';
    ctx.lineWidth = 1.5;
    ctx.fillRect(27, 18, 7, 13);
    ctx.strokeRect(27, 18, 7, 13);
    ctx.fillStyle = '#D6A050';
    ctx.fillRect(29, 21, 3, 2);

    // Utility jacket torso
    ctx.fillStyle = jacket;
    ctx.fillRect(11, 17, 18, 14);
    ctx.strokeRect(11, 17, 18, 14);

    // Belt + brass buckle
    ctx.fillStyle = '#3B231A';
    ctx.fillRect(11, 28, 18, 3);
    ctx.fillStyle = '#D6A050';
    ctx.fillRect(18, 28, 4, 3);

    // Red bandana
    ctx.fillStyle = '#C93B2B';
    ctx.beginPath();
    ctx.moveTo(13, 17);
    ctx.lineTo(27, 17);
    ctx.lineTo(20, 24);
    ctx.closePath();
    ctx.fill();

    // Face
    ctx.fillStyle = '#EADCC3';
    ctx.beginPath();
    ctx.arc(20, 13, 6.2, 0, Math.PI * 2);
    ctx.fill();
    // Eyes
    ctx.fillStyle = '#192A32';
    ctx.fillRect(17, 12, 2, 2);
    ctx.fillRect(21, 12, 2, 2);

    // Cowboy hat brim & crown
    ctx.fillStyle = '#4B2E22';
    ctx.strokeStyle = '#192A32';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(20, 9.5, 14, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#5E3A2B';
    ctx.beginPath();
    ctx.moveTo(11, 9);
    ctx.lineTo(14, 2);
    ctx.lineTo(26, 2);
    ctx.lineTo(29, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hat band
    ctx.fillStyle = '#AD5035';
    ctx.fillRect(12.5, 7, 15, 2);

    // Hat badge (star / crescent / sun)
    ctx.fillStyle = '#D6A050';
    if (appearance.hatBadge === 'star') {
      ctx.fillRect(19, 3.5, 2, 4);
      ctx.fillRect(18, 4.5, 4, 2);
    } else if (appearance.hatBadge === 'crescent') {
      ctx.beginPath();
      ctx.arc(20, 5.2, 2.2, 0.3, Math.PI * 1.7);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(20, 5.2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  return key;
}

export function ensureSharedSprites(scene: Phaser.Scene): void {
  if (!scene.textures.exists('dog-scout')) {
    makeCanvasTexture(scene, 'dog-scout', 34, 28, (ctx) => {
      // Shadow
      ctx.fillStyle = 'rgba(25, 42, 50, 0.3)';
      ctx.beginPath();
      ctx.ellipse(17, 24, 11, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Legs
      ctx.fillStyle = '#EADCC3';
      ctx.fillRect(8, 17, 3, 7);
      ctx.fillRect(13, 18, 3, 6);
      ctx.fillRect(20, 17, 3, 7);
      ctx.fillRect(24, 18, 3, 6);

      // Brittany spaniel body (white with chestnut brown saddle patch)
      ctx.fillStyle = '#F3EAD8';
      ctx.strokeStyle = '#192A32';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(16, 15, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Chestnut brown back patch + bobtail
      ctx.fillStyle = '#8C4A2F';
      ctx.beginPath();
      ctx.ellipse(13, 13.5, 5, 3.5, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(6, 13, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Head + snout
      ctx.fillStyle = '#F3EAD8';
      ctx.beginPath();
      ctx.arc(25, 10, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#192A32';
      ctx.fillRect(29, 9.5, 2, 2); // Nose
      ctx.fillRect(26, 8, 1.5, 1.5); // Eye

      // Floppy brown spaniel ear
      ctx.fillStyle = '#7D3E25';
      ctx.beginPath();
      ctx.ellipse(22.5, 11, 2.5, 4.2, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Red bandana
      ctx.fillStyle = '#C93B2B';
      ctx.beginPath();
      ctx.moveTo(20, 14);
      ctx.lineTo(27, 14.5);
      ctx.lineTo(23.5, 19);
      ctx.closePath();
      ctx.fill();
    });
  }

  if (!scene.textures.exists('prop-joshua')) {
    makeCanvasTexture(scene, 'prop-joshua', 44, 52, (ctx) => {
      ctx.fillStyle = 'rgba(25, 42, 50, 0.28)';
      ctx.beginPath();
      ctx.ellipse(22, 47, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4B3A2C';
      ctx.fillRect(19, 18, 6, 29);
      ctx.fillRect(10, 26, 11, 4);
      ctx.fillRect(10, 16, 4, 12);
      ctx.fillRect(23, 22, 11, 4);
      ctx.fillRect(30, 12, 4, 12);

      // Spiky sage tufts
      ctx.fillStyle = '#6C7D62';
      for (const [cx, cy] of [
        [22, 14],
        [12, 14],
        [32, 10],
      ]) {
        ctx.beginPath();
        ctx.arc(cx!, cy!, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#929F87';
        ctx.beginPath();
        ctx.arc(cx! - 1, cy! - 2, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6C7D62';
      }
    });
  }

  if (!scene.textures.exists('prop-cactus')) {
    makeCanvasTexture(scene, 'prop-cactus', 24, 30, (ctx) => {
      ctx.fillStyle = 'rgba(25, 42, 50, 0.25)';
      ctx.beginPath();
      ctx.ellipse(12, 26, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5F775A';
      ctx.fillRect(10, 8, 5, 18);
      ctx.fillRect(5, 13, 5, 3);
      ctx.fillRect(5, 10, 3, 6);
      ctx.fillRect(15, 15, 5, 3);
      ctx.fillRect(17, 11, 3, 7);
    });
  }

  if (!scene.textures.exists('prop-solar')) {
    makeCanvasTexture(scene, 'prop-solar', 64, 40, (ctx) => {
      ctx.fillStyle = '#192A32';
      ctx.fillRect(4, 6, 56, 28);
      ctx.fillStyle = '#3B616E';
      ctx.fillRect(7, 9, 50, 22);
      ctx.strokeStyle = '#EADCC3';
      ctx.lineWidth = 1;
      for (let x = 19; x < 57; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, 9);
        ctx.lineTo(x, 31);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(7, 20);
      ctx.lineTo(57, 20);
      ctx.stroke();
    });
  }
}

export function drawAntennaTexture(
  scene: Phaser.Scene,
  pennant: PennantColor,
  upgraded: boolean,
): string {
  const key = `ranch-antenna-${pennant}-${upgraded ? 'upg' : 'std'}`;
  if (scene.textures.exists(key)) return key;

  makeCanvasTexture(scene, key, 88, 128, (ctx) => {
    // Concrete pad
    ctx.fillStyle = '#7A766B';
    ctx.strokeStyle = '#192A32';
    ctx.lineWidth = 2;
    ctx.fillRect(10, 86, 68, 36);
    ctx.strokeRect(10, 86, 68, 36);

    // Steel lattice mast
    ctx.strokeStyle = '#192A32';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(44, 16);
    ctx.lineTo(24, 108);
    ctx.moveTo(44, 16);
    ctx.lineTo(64, 108);
    ctx.moveTo(31, 78);
    ctx.lineTo(57, 78);
    ctx.moveTo(35, 56);
    ctx.lineTo(53, 56);
    ctx.moveTo(39, 36);
    ctx.lineTo(49, 36);
    ctx.stroke();

    // Upgraded wideband parabolic dish vs legacy dipole
    if (upgraded) {
      ctx.fillStyle = '#EADCC3';
      ctx.strokeStyle = '#192A32';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(44, 24, 18, Math.PI * 0.15, Math.PI * 0.85, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D6A050';
      ctx.beginPath();
      ctx.arc(44, 16, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#EADCC3';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(26, 22);
      ctx.lineTo(62, 22);
      ctx.stroke();
      ctx.fillStyle = '#D6A050';
      ctx.beginPath();
      ctx.arc(44, 16, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Customizable Pennant flag
    ctx.fillStyle = PENNANT_HEX[pennant];
    ctx.strokeStyle = '#192A32';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(44, 26);
    ctx.lineTo(74, 33);
    ctx.lineTo(44, 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  return key;
}
