G = {
"V": [r" __  __     ",
      r"/\ \/\ \    ",
      r"\ \ \ \ \   ",
      r" \ \ \ \ \  ",
      r"  \ \ \_/ \ ",
      r"   \ `\___/ ",
      r"    `\/__/  "],
"I": [r" ______     ",
      r"/\__  _\    ",
      r"\/_/\ \/    ",
      r"   \ \ \    ",
      r"    \_\ \__ ",
      r"    /\_____\ ",
      r"    \/_____/ "],
"S": [r" ____       ",
      r"/\  _`\     ",
      r"\ \,\L\_\   ",
      r" \/_\__ \   ",
      r"   /\ \L\ \ ",
      r"   \ `\____\ ",
      r"    \/_____/ "],
"J": [r"   _____    ",
      r"  /\___ \   ",
      r"  \/__/\ \  ",
      r"     _\ \ \ ",
      r"    /\ \_\ \ ",
      r"    \ \____/ ",
      r"     \/___/  "],
"A": [r" ______     ",
      r"/\  _  \    ",
      r"\ \ \L\ \   ",
      r" \ \  __ \  ",
      r"  \ \ \/\ \ ",
      r"   \ \_\ \_\ ",
      r"    \/_/\/_/ "],
"R": [r" ____       ",
      r"/\  _`\     ",
      r"\ \ \L\ \   ",
      r" \ \ ,  /   ",
      r"  \ \ \\ \  ",
      r"   \ \_\ \_\ ",
      r"    \/_/\/ / "],
}
W = 13
rows = ["".join(G[c][i].ljust(W) for c in "VISJAR").rstrip() for i in range(7)]
print("\n".join(rows))
print()
import html
out=[]
for i in range(7):
    line=""
    for c in "VISJAR":
        w=max(len(r.rstrip()) for r in G[c])+1
        g=G[c][i].ljust(w)
        if c=="A" and i==3:
            g=html.escape(g[:6])+'<b class="dot">__</b>'+html.escape(g[8:])
        else: g=html.escape(g)
        line+=g
    out.append(line.rstrip())
print("\n".join(out))
