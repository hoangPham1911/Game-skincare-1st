"""python tools/contact.py out.png columns width a.png b.png ...   Puts pictures side by side for review."""
import sys
from PIL import Image
out, cols, w, *files = sys.argv[1:]; cols, w = int(cols), int(w); ims = [Image.open(f).convert('RGB') for f in files]
ims = [i.resize((w, round(i.height * w / i.width)), Image.LANCZOS) for i in ims]; h = max(i.height for i in ims); rows = -(-len(ims) // cols)
sheet = Image.new('RGB', (cols * w, rows * h)); [sheet.paste(im, (k % cols * w, k // cols * h)) for k, im in enumerate(ims)]; sheet.save(out)
