"""Author: Jeroen Jonckheer. Turns the frames of the demo recording into media/demo.gif (needs Pillow)."""
import pathlib

from PIL import Image

FRAME_MS = 80
ACCENTS = ["#C50F1F", "#8A5A00", "#0E700E", "#0F6CBD", "#616161"]
frames = []
for path in sorted(pathlib.Path("demo-output/frames").glob("*.png")):
    image = Image.open(path).convert("RGB")
    image = image.resize((900, round(image.height * 900 / image.width)), Image.LANCZOS)
    if frames and frames[-1][0].tobytes() == image.tobytes():
        frames[-1][1] += FRAME_MS  # nothing moved: show the same frame longer
    else:
        frames.append([image, FRAME_MS])
# One palette for all frames prevents flicker and keeps the file small.
height = frames[0][0].height
strip = Image.new("RGB", (900, height * 4 + 100 * len(ACCENTS)))
# Small areas would lose their colour to the photo, so the colours that carry meaning get a large share.
for i, colour in enumerate(ACCENTS):
    strip.paste(colour, (0, height * 4 + i * 100, 900, height * 4 + (i + 1) * 100))
for i, k in enumerate((0, len(frames) // 3, len(frames) * 2 // 3, len(frames) - 1)):
    strip.paste(frames[k][0], (0, i * height))
palette = strip.quantize(200)
images = [image.quantize(palette=palette, dither=Image.Dither.NONE) for image, _ in frames]
images[0].save("media/demo.gif", save_all=True, append_images=images[1:], duration=[ms for _, ms in frames], loop=0, optimize=True)
print(len(images), "frames,", sum(ms for _, ms in frames) / 1000, "s,", pathlib.Path("media/demo.gif").stat().st_size // 1024, "KB")
