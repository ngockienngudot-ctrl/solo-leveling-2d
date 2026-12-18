// Pixel coordinates are relative to the seat cushion. The original standing
// sprites are 46 px high, with roughly 28 px of that occupied by the head.
const outfits = {
  han: { chin: 244, headHeight: 24, coat: '#1d243e', light: '#384663', trim: '#eb505a', pants: '#272c42', shoe: '#302535', lap: true },
  player: { chin: 71, coat: '#181920', light: '#353747', trim: '#f2f0f5', pants: '#272937', shoe: '#353441', lap: true },
  jinho: { chin: 65, coat: '#60728c', light: '#c6d8e3', trim: '#ffc754', pants: '#3c4b62', shoe: '#875439' },
  cust1: { chin: 70, coat: '#bc9a75', light: '#efd9ad', trim: '#fff2cc', pants: '#354766', shoe: '#694030', lap: true },
  cust2: { chin: 61, coat: '#a55c61', light: '#e99a94', trim: '#f9e9dd', pants: '#41455a', shoe: '#634243' },
};

// The hip sinks into the seat. The near knee turns down before the table
// edge, while the far shoe peeks out below the table apron (y = 6).
const seated = [
  '......########',
  '....##cccccttt##',
  '...#cllllcctttt#',
  '..#cclllccctttt#',
  '..#ccllcccctttt#',
  '.#cccllcccctttt#',
  '.#cccllcccctttt#',
  '.#cccllcccctttt#',
  '.#ccccccccctttt#######',
  '.#ccccccccc####pppppp##',
  '.#cccccc###pppppppppppp#',
  '.#cccccc#pppppppppppppp#',
  '..#ccccc#ppppppppppdppp#',
  '...######dddddddddddppp#',
  '.........##########dppp#',
  '..................#dppp#',
  '..................#dppp#',
  '..................#dppp#',
  '..................#dpppp#ddd#',
  '...................#dppp#ddd###',
  '...................#dppp#dsssss#',
  '...................#dddd########',
  '...................#ssss##',
  '...................#ddsssss#',
  '...................#dddsssss#',
  '....................########',
];

const lapSleeve = [
  '..#####',
  '.#llccc#',
  '#lccccc#',
  '#lccccc#',
  '#lcccc##',
  '#dcccc######',
  '.#dcccllllct####',
  '..#dccccccct#hhh#',
  '...##########hhb#',
  '.............###',
];

const tableSleeve = [
  '..#####',
  '.#llllc#',
  '#llcllc#............####',
  '#lcccc#.........####hhhh#',
  '#lcccc#.....####lct#bhhb#',
  '#cccccl#####llccctt#####',
  '.#dccclllllccccc###',
  '..##dccccccc####',
  '....########',
];

// Facing the camera, the waist disappears behind the table. The hands
// overlap the edge, with a little space between the elbows and the torso.
const behind = [
  '......############',
  '....##cllttttllccc##',
  '...#llccclttlccclll#',
  '..#lllccllttllccllll#',
  '..#llc#clttttlc#cllc#',
  '.#lllc#ccttttcc#clllc#',
  '.#llcc#ccttttcc#ccllc#',
  '.#llcc#ccttttcc#ccllc#',
  '.#clll##cttttc##lllc#',
  '..#ccllt#######tllcc#',
  '...###t#hhh##hhht###',
  '......#hhhb##bhhh#',
  '.......####..####',
];

const bodies = new Map();

function getBody(style, rear) {
  const key = rear ? behind : style.lap ? lapSleeve : tableSleeve;
  if (!bodies.has(style)) bodies.set(style, new Map());
  const variants = bodies.get(style);
  if (variants.has(key)) return variants.get(key);

  const body = document.createElement('canvas');
  body.width = 40;
  body.height = 30;
  const ctx = body.getContext('2d');
  const palette = {
    '#': '#140f18', d: '#191a25', c: style.coat, l: style.light,
    t: style.trim, p: style.pants, s: style.shoe, h: '#ffe1c6', b: '#cc8f79',
  };
  const stamp = (rows, x, y) => {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] === '.') continue;
        ctx.fillStyle = palette[row[i]];
        ctx.fillRect(x + i, y + j, 1, 1);
      }
    });
  };

  // Canvas origin (13, 14) is the cushion center in both poses.
  if (rear) {
    stamp(behind, 2, 5);
  } else {
    stamp(seated, 5, 3);
    stamp(key, 9, 4);
  }
  variants.set(key, body);
  return body;
}

function drawHead(ctx, sprite, style, rear, nod) {
  const h = style.headHeight ?? Math.round(style.chin * 0.41);
  const width = sprite.naturalWidth;
  if (rear) {
    ctx.drawImage(sprite, 0, 0, width, style.chin, -15, -7 - h + nod, 30, h);
    return;
  }

  // Keep the near eye and fringe readable in a three-quarter view.
  const split = Math.round(width * 0.30);
  const x = (style.lap ? -14 : -12) + nod;
  ctx.drawImage(sprite, 0, 0, split, style.chin, x, -10 - h, 13, h);
  ctx.drawImage(sprite, split, 0, width - split, style.chin, x + 13, -10 - h, 16, h);
}

export function drawCafeGuest(ctx, camera, guest, sprite, time, outfit = guest.spriteKey) {
  if (!sprite?.naturalWidth) return;
  const style = outfits[outfit];
  const rear = guest.behindTable;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(guest.x - Math.round(camera.x), guest.y - Math.round(camera.y));
  ctx.scale(guest.facing, 1);
  if (!rear) {
    ctx.fillStyle = 'rgba(49, 23, 16, 0.42)';
    ctx.beginPath();
    ctx.ellipse(1, 3, 11, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(38, 20, 16, 0.22)';
    ctx.beginPath();
    ctx.ellipse(17, 16, 6, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.drawImage(getBody(style, rear), -13, -14);
  const nod = Math.sin(time * 1.7 + guest.x) > 0.7 ? 1 : 0;
  drawHead(ctx, sprite, style, rear, nod);
  ctx.restore();
}
