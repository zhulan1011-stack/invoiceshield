from PIL import Image, ImageDraw, ImageFont
import pathlib, textwrap
base=pathlib.Path(__file__).parent
shots=[
('01-home.png','1. Buka demo. Lihat kartu pertama: Pacific Retail Group, ACCEPT 97.41.'),
('02-accept.png','2. Tap Why this verdict? Faktor risiko harus terbuka dan poinnya jelas.'),
('03-haircut.png','3. Scroll ke Meridian: HAIRCUT 71.53. Tap Simulate escrow terms.'),
('04-convert.png','4. HarbourBuild: CONVERT 52.14, upfront 30%, 3 tranches.'),
('05-reject.png','5. QuickFlip: REJECT 24.43. Hard gate duplicate invoice, escrow terkunci.'),
]
font=ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',24)
small=ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',19)
out=base/'video-frames'; out.mkdir(exist_ok=True)
for i,(name,caption) in enumerate(shots,1):
    im=Image.open(base/'screenshots'/name).convert('RGB').resize((390,844))
    canvas=Image.new('RGB',(390,960),(11,18,32)); canvas.paste(im,(0,0))
    d=ImageDraw.Draw(canvas); d.rectangle((0,844,390,960),fill=(16,30,51))
    y=856
    for line in textwrap.wrap(caption,34):
        d.text((18,y),line,font=small,fill=(232,238,247)); y+=25
    canvas.save(out/f'frame-{i:02d}.png')
print('frames',len(shots))
