from PIL import Image, ImageDraw, ImageFont
W,H=1200,630; im=Image.new('RGB',(W,H),'#0E0D0B'); d=ImageDraw.Draw(im)
for r,c in [(520,'#2a1206'),(380,'#4a1e0a')]: d.ellipse((-200,-200,-200+2*r,-200+2*r),fill=c)
B='/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'; R='/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'
d.text((80,90),"⚡ MINUTEFORM",font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',34),fill='#FF7433')
f1=ImageFont.truetype(B,84); f2=ImageFont.truetype(R,36)
d.text((80,180),"Website leads to your",font=f1,fill='#F4F1EA'); d.text((80,280),"phone in seconds.",font=f1,fill='#FF7433')
d.text((80,420),"Form backend · ntfy push, Slack, Teams, signed webhooks",font=f2,fill='#B9B2A4'); d.text((80,470),"Free plan · Pro $19/mo · minuteform.pages.dev",font=f2,fill='#B9B2A4')
im.save('site-src/og.png'); im.save('public/og.png')
