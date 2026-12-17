import sys
from PIL import Image
# usage: montage.py out.jpg seg_height img1 [img2...]  -> each image split in segments placed side by side
out, seg = sys.argv[1], int(sys.argv[2])
tiles = []
for f in sys.argv[3:]:
    im = Image.open(f)
    if im.width > 500:
        r = 400 / im.width; im = im.resize((400, int(im.height * r)))
    for y in range(0, im.height, seg):
        tiles.append(im.crop((0, y, im.width, min(y+seg, im.height))))
W = sum(t.width + 8 for t in tiles); H = seg
M = Image.new('RGB', (W, H), (255, 0, 255))
x = 0
for t in tiles:
    M.paste(t, (x, 0)); x += t.width + 8
M.save(out, quality=45)
print(out, M.size)
