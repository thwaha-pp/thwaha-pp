import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import * as icons from 'simple-icons'
import subset from 'subset-font'
import { XMLValidator } from 'fast-xml-parser'

const config = JSON.parse(await readFile('profile/config.json'))
const fontDir = 'node_modules/@fontsource/jetbrains-mono/'
const font = await readFile(fontDir + 'files/jetbrains-mono-latin-600-normal.woff2')
const crop = await sharp('profile/avatar.jpg').extract({ left: 172, top: 12, width: 970, height: 970 })
  .greyscale().raw().toBuffer()
// Exclude the white backdrop before averaging so it can't brighten the hairline.
const photo = Array.from({length: 40 * 40}, (_, i) => {
  const x = i % 40, y = Math.floor(i / 40)
  const edge = n => Math.round(n * 970 / 40)
  // Fine strands blend with white above the forehead. Reject those mixed highlights.
  const cutoff = y < 11 || x >= 32 ? 155 : 246
  let sum = 0, count = 0
  for (let row = edge(y); row < edge(y + 1); row++) {
    for (let col = edge(x); col < edge(x + 1); col++) {
      const luminance = crop[row * 970 + col]
      if (luminance < cutoff) {
        sum += luminance
        count++
      }
    }
  }
  if (count < (edge(x+1)-edge(x)) * (edge(y+1)-edge(y)) * 0.45) return null
  const mean = sum / count
  return [34, 74, 119, 156, 184, 209].filter(level => mean >= level).length
})
const range = n => Array.from({ length: n }, (_,i) => i)
const noise = i => Math.abs(Math.sin(i * 41.37 + 19) * 9876) % 1
const iso = d => d.toISOString().slice(0,10)
const today = iso(new Date())
let data
try {
  const cache = JSON.parse(await readFile('profile/data/github.json'))
  if (cache.username === config.username) data = cache
} catch (e) { if (e.code !== 'ENOENT') throw e }
const sample = !data
data ??= {
  commits: 328, prs: 24, issues: 11, stars: 42, repos: 18,
  languages: { TypeScript: 42, JavaScript: 26, CSS: 14, Python: 10, HTML: 5, C: 3 },
  days: range(365).map(i => [iso(new Date(Date.parse(today)-(364-i)*86400000)), Math.max(0, Math.floor(noise(i)*12)-3)])
}

const glyphs = {
  t:[4,4,31,4,4,4,3], h:[16,16,22,25,17,17,17],
  w:[0,0,17,17,21,21,10], a:[0,0,14,1,15,17,15]
}
const rows = []
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const accent = '#328CFF'
const folder = 'profile/cards/'
await mkdir(folder,{recursive:true})
const output = new Set()

for (const dark of [false,true]) {
  const [bg,border,ink,muted,...blue] = (dark
    ? '#0B1120 #1E304D #F0F6FF #91A8C9 #17243B #153E75 #1D60B5 #328CFF #75BCFF'
    : '#F0F6FF #CBDDF5 #0B1930 #526B8C #E0EAF7 #B8D5FF #75B3FF #328CFF #1255B8').split(' ')
  const strong = blue[4]
  const shades = dark ? ['#163561','#1C4884','#235CA4','#2973CD',accent,'#509EFA','#73B5FF']
    : ['#092659','#103C82','#1255B8','#206EDA',accent,'#65AAFF','#99C8FF']
  let body = '', letters = ''
  function rect(x,y,w,h,color,r=3) {
    body += '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'"/>'
  }
  function animate(ms, draw, kind='pop') {
    body += '<g class="'+kind+'" style="animation-delay:'+Math.round(ms)+'ms">'
    draw()
    body += '</g>'
  }
  function square(x,y,s,color,ms,kind,r=2) {
    animate(ms,()=>rect(x,y,s,s,color,r),kind)
  }
  function label(x,y,value,size=22,color=ink,anchor='start',ms=250) {
    letters += value
    animate(ms,()=> {
      body += '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" text-anchor="'+anchor+'">'+escape(value)+'</text>'
    },'rise')
  }
  function title(value,width=1280,stats=false) {
    for (const i of [0,1,2,3]) square(34+i%2*13,32+Math.floor(i/2)*13,10,i===1?blue[2]:accent,i*90)
    label(74,54,value,27)
    if (stats && sample) label(width-32,52,'Sample data',17,muted,'end')
  }
  async function card(id,w,h,alt,url='',percent=100) {
    const bytes = await subset(font,[...new Set(letters)].join(''),{targetFormat:'woff2'})
    const style = `
      @font-face{font-family:Jet;src:url(data:font/woff2;base64,${bytes.toString('base64')}) format('woff2')}
      text{font-family:Jet,monospace}
      @media (prefers-reduced-motion:no-preference){
        g[class]{transform-box:fill-box;transform-origin:center;animation:pop 12s ease-in-out infinite backwards}
        g.flip{animation-name:flip}g.drop{animation-name:drop}g.rise{animation-name:rise}
        g.shine{animation-name:shine}g.flash{animation-name:flash}
      }
      @keyframes pop{0%,85%,100%{opacity:0;transform:scale(.2)}2%{transform:scale(1.12)}4%,81%{opacity:1;transform:scale(1)}}
      @keyframes flip{0%,85%,100%{opacity:0;transform:rotateY(90deg)}5%,81%{opacity:1;transform:rotateY(0)}}
      @keyframes drop{0%{opacity:0;transform:translateY(-40px)}4%,81%{opacity:1;transform:translateY(0)}85%,100%{opacity:0}}
      @keyframes rise{0%,85%,100%{opacity:0;transform:translateY(6px)}4%,81%{opacity:1;transform:translateY(0)}}
      @keyframes shine{0%,85%,100%{opacity:0}3%,10%,18%,81%{opacity:1;filter:brightness(1)}14%{filter:brightness(1.55)}}
      @keyframes flash{0%,79%,100%{opacity:0}4%,70%{opacity:1}}
    `
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<title>${escape(alt)}</title><style>${style}</style>
<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="22" fill="${bg}" stroke="${border}" stroke-width="2"/>
${body}</svg>`
    const path = id+'-'+(dark?'dark':'light')+'.svg'
    const valid = XMLValidator.validate(svg)
    if (valid !== true) throw Error(path+JSON.stringify(valid))
    await sharp(Buffer.from(svg)).resize(320).png().toBuffer()
    await writeFile(folder+path,svg)
    output.add(path)
    if (!dark) {
      if (!rows.length || rows.at(-1).length === Math.floor(100/rows.at(-1)[0].percent) || rows.at(-1)[0].percent !== percent) rows.push([])
      rows.at(-1).push({id,alt,url,percent})
    }
    body = letters = ''
  }

  photo.forEach((tone,i)=>{
    const x=i%40, y=Math.floor(i/40)
    square(34+x*9,31+y*9,7.7,tone===null?blue[0]:shades[tone],(x+y)*14,'pop',1.6)
  })
  const name = [...config.name.toLowerCase()]
  const columns = name.length*6+3, step = Math.min(20,810/columns)
  for (let x=0;x<columns;x++) for (let y=0;y<11;y++) {
    const left=438+x*step, top=32+y*step
    const index=Math.floor((x-2)/6), bit=4-(x-2)%6
    const lit=bit>=0 && (glyphs[name[index]]?.[y-2] & (1<<bit))
    square(left,top,step-3,blue[Math.floor(noise(x*11+y)**4*3)],x*11+y*12)
    if (lit) square(left,top,step-3,dark?strong:(y<6?accent:strong),620+x*32,'shine')
  }
  label(438,310,config.role,30,ink,'start',1100)
  square(440,350,14,accent,1300)
  label(470,364,config.location,23,muted,'start',1350)
  await card('header',1280,420,[config.name,config.role,config.location].join(' | '))

  title('git log --graph')
  config.about.forEach(([message,date],i)=>{
    const y=109+i*60, delay=300+i*320
    if (i) for (let j=1;j<6;j++) square(43,y-68+j*10,5,blue[2],delay-320+j*50)
    square(37,y-16,17,i?blue[2]:accent,delay)
    label(75,y,createHash('sha1').update(message).digest('hex').slice(0,7),21,strong,'start',delay)
    if (!i) label(190,y,'(HEAD -> main)',21,strong,'start',delay)
    label(i?190:386,y,message,22,ink,'start',delay+80)
    label(1240,y,date,20,muted,'end',delay+120)
  })
  await card('about',1280,92+config.about.length*60,config.about.map(a=>a.join(' / ')).join(' · '))

  function logo(name,x,y,size) {
    const key = ({'C++':'cplusplus','Node.js':'nodedotjs','Next.js':'nextdotjs',Email:'gmail'})[name] ?? name.toLowerCase().replaceAll(' ','')
    const icon=icons['si'+key[0].toUpperCase()+key.slice(1)]
    const fallback = {
      'Visual Studio Code':'M18 2L3 16l-2-2 17-12 4 2v16l-4 2L1 10l2-2 15 14Z M18 2v20',
      LinkedIn:'M3 9v12h3V9Z M3 3h3v3H3Z M10 21V9h3v2q8-6 8 4v6h-3v-6q0-5-5-1v7Z',
      CSS3:'M3 2h18l-2 18-7 2-7-2Z M7 7h10l-1 10-4 1-4-1 M8 12h8'
    }
    body += '<g transform="translate('+x+' '+y+') scale('+size/24+')">'+(icon?
      '<path fill="'+strong+'" d="'+icon.path+'"/>':
      '<path fill="none" stroke="'+strong+'" stroke-width="1.7" d="'+(fallback[name]??'M8 6L2 12l6 6M16 6l6 6-6 6')+'"/>')+'</g>'
  }
  title('Tech stack')
  config.stack.forEach((name,i)=>{
    const x=36+i%8*153, y=84+Math.floor(i/8)*154
    animate(180+i*94,()=>{
      rect(x,y,138,138,blue[0],13)
      logo(name,x+42,y+21,54)
      const words=name==='Visual Studio Code'?['Visual Studio','Code']:[name]
      words.forEach((word,j)=>label(x+69,y+111-(words.length-1)*10+j*21,word,Math.min(18,210/word.length),ink,'middle',180+i*94))
    },'flip')
  })
  await card('stack',1280,102+154*Math.ceil(config.stack.length/8),config.stack.join(', '))

  const stats = ['Commits','PRs','Issues','Stars','Repos']
  const values = stats.map(k=>data[k.toLowerCase()])
  const max = Math.log1p(Math.max(1,...values.map(v=>v??0)))
  title('GitHub stats',630,true)
  values.forEach((v,i)=>{
    const x=86+i*114
    const count=v?Math.ceil(10*Math.log1p(v)/max):0
    for (let j=0;j<10;j++) for (let k=0;k<3;k++) {
      square(x-28+k*20,306-j*20,17,j<count?(j===count-1?strong:accent):blue[0],120+i*110+j*95+k*30,'drop')
    }
    label(x,309-count*20,v??'N/A',24,ink,'middle',380+i*110+count*95)
    label(x,361,stats[i],20,muted,'middle')
  })
  const prefix=sample?'Sample data. ':''
  await card('stats',630,398,prefix+stats.map((s,i)=>s+' '+(values[i]??'unavailable')).join(', '),'',49)

  title('Languages',630,true)
  const entries=Object.entries(data.languages??{}).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1])
  const total=entries.reduce((s,e)=>s+e[1],0)
  if (entries.length>6) entries.push(['Other',entries.splice(5).reduce((s,e)=>s+e[1],0)])
  const colors=[strong,accent,blue[2],dark?'#448FD0':'#256BC8',blue[1],muted]
  let sum=0,filled=0
  const legend=[]
  entries.forEach(([name,size],i)=>{
    sum+=size
    const end=Math.round(100*sum/total), percent=end-filled
    if (!percent) return
    const y=121+legend.length*46
    legend.push(name+' '+percent+'%')
    square(345,y-16,17,colors[i],250+i*150)
    label(375,y,name,Math.min(20,255/name.length))
    label(596,y,percent+'%',20,muted,'end')
    for (;filled<end;filled++) square(34+filled%10*28,87+Math.floor(filled/10)*28,24,colors[i],150+filled*16)
  })
  if (!total) label(315,216,'Language sizes unavailable',22,muted,'middle')
  await card('languages',630,398,prefix+(legend.join(', ')||'Language sizes unavailable'),'',49)

  title('Contribution streak',1280,true)
  const days=data.days??[]
  const dateText=d=>new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
  let run=[],best=[],current=[],contributions=0
  days.forEach(([d,n],i)=>{
    contributions+=n
    if (n) run.push(i)
    else if (d!==today) run=[]
    if (run.length>best.length) best=run.slice()
  })
  current=run
  const dates=indices=>indices.length?dateText(days[indices[0]][0])+' - '+dateText(days[indices.at(-1)][0]):''
  if (days.length) {
    const offset=new Date(days[0][0]).getUTCDay()
    const peak=Math.max(1,...days.map(d=>d[1]))
    let last=-100
    days.forEach(([d,n],i)=>{
      const col=Math.floor((i+offset)/7), row=(i+offset)%7
      const x=35+col*16,y=123+row*16
      if (d.endsWith('-01') && col-last>=4 && col<51) {
        label(x,106,dateText(d).split(' ')[0],16,muted)
        last=col
      }
      square(x,y,13,blue[n?Math.ceil(4*Math.sqrt(n/peak)):0],col*17+row*12)
      const j=best.indexOf(i)
      if (j>=0) square(x,y,13,accent,1150+j*1200/best.length,'flash')
    })
    label(35,286,days[0][0]+'  /  '+days.at(-1)[0],18,muted)
    label(650,286,'Less',16,muted)
    blue.forEach((color,i)=>square(704+i*20,272,16,color,i*80))
    label(812,286,'More',16,muted)
    ;[['Contributions',contributions],['Current',current.length],['Longest',best.length]].forEach(([key,v],i)=>{
      const y=109+79*i
      label(935,y,key,21)
      label(1244,y,v+(i?(v===1?' day':' days'):''),23,strong,'end',550+i*170)
      label(935,y+27,i?dates(i===1?current:best):'Past year',17,muted)
    })
  } else label(640,170,'Contribution calendar unavailable',24,muted,'middle')
  await card('streak',1280,325,prefix+(days.length?contributions+' contributions, current streak '+current.length+' days, longest '+best.length+' days':'Contribution calendar unavailable'))

  title('Featured projects')
  await card('projects',1280,88,'Featured projects')
  for (const [i,p] of config.projects.entries()) {
    const wide=i===config.projects.length-1 && i%2===0, w=wide?1280:630
    const lines=['']
    for (const word of p.description.split(' ')) {
      if ((lines.at(-1).length+word.length+1)*12>w-68) lines.push('')
      lines[lines.length-1]=(lines.at(-1)+' '+word).trim()
    }
    const h=Math.max(wide?2:3,lines.length)*29+159
    for (let j=0;j<5;j++) {
      square(w-64+j*6,34,5,accent,j*70)
      if (j) square(w-40,34+j*6,5,accent,j*70)
      if (j) square(w-40-j*6,34+j*6,5,accent,j*70)
    }
    label(34,59,p.name,32)
    lines.forEach((line,j)=>label(34,103+j*29,line,20,muted,'start',380+j*130))
    square(35,h-49,14,accent,650)
    label(60,h-36,p.language,18,strong,'start',650)
    let x=80+p.language.length*11
    p.tags.forEach((tag,j)=>{
      const left=x, width=tag.length*9.6+20
      animate(790+j*130,()=>rect(left,h-59,width,34,blue[0],6))
      label(left+10,h-36,tag,16,ink,'start',790+j*130)
      x+=width+9
    })
    await card('project-'+(i+1),w,h,p.name+' — '+p.description,p.url,wide?100:49)
  }
  for (const [name,url] of Object.entries(config.links)) {
    animate(160,()=>logo(name,32,27,42),'flip')
    label(96,57,name,26)
    await card('link-'+name.toLowerCase(),300,96,name,url,23)
  }
  label(34,63,'git push origin main',23)
  for (let i=0;i<28;i++) square(344+i*21,46,17,i%7===6?strong:accent,180+i*59)
  label(1246,63,'Everything up-to-date',22,strong,'end',1860)
  await card('footer',1280,108,'git push origin main — Everything up-to-date')
}

for (const file of await readdir(folder)) {
  if (/^(project-\d+|link-[a-z]+)-(dark|light)\.svg$/.test(file) && !output.has(file)) await unlink(folder+file)
}
const readme=rows.map(row=>'<p align="center">\n'+row.map(({id,alt,url,percent})=>{
  const picture=`<picture><source media="(prefers-color-scheme: dark)" srcset="${folder}${id}-dark.svg"><img src="${folder}${id}-light.svg" width="${percent}%" alt="${escape(alt)}"></picture>`
  return url?'<a href="'+escape(url)+'">'+picture+'</a>':picture
}).join('\n')+'\n</p>').join('\n\n')
await writeFile('README.md',readme+'\n')
console.log('Validated and rendered',output.size,'SVGs')
