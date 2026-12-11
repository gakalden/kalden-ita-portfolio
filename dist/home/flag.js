// The red, blue and yellow are sampled from the supplied Tibetan flag.
export function drawFlag(ctx, w, h, rise) {
  const left=w*.033, right=w*.967, top=h*.09, base=h*.94;
  const cx=w*.525, peak=h*.455, radius=Math.min(w*.062,h*.078);
  const cy=peak+(1-rise)*radius*2.5;
  const perimeter=[[left,base],[left,h*.74],[left,peak],[left,h*.28],
    [left,top],[w*.27,top],[cx,top],[w*.76,top],[right,top],
    [right,h*.28],[right,peak],[right,h*.74],[right,base]];
  ctx.save();
  ctx.fillStyle='rgba(255,255,255,.22)';
  ctx.fillRect(left,top,right-left,base-top);
  for(let i=1;i<perimeter.length;i++) {
    ctx.fillStyle=i%2?'rgba(218,37,28,.0621)':'rgba(41,22,111,.0621)';
    ctx.beginPath();ctx.moveTo(cx,peak);ctx.lineTo(...perimeter[i-1]);
    ctx.lineTo(...perimeter[i]);ctx.closePath();ctx.fill();
  }
  ctx.strokeStyle='rgba(244,225,9,.1242)';
  ctx.lineWidth=Math.min(w,h)*.009;
  ctx.beginPath();ctx.moveTo(right,top);ctx.lineTo(left,top);
  ctx.lineTo(left,base);ctx.lineTo(right,base);ctx.stroke();

  const sun=new Path2D();
  const start=(-201*Math.PI/180)-.035;
  let previous=start;
  for(let i=0;i<13;i++) {
    const angle=(-201+i*18.5)*Math.PI/180;
    const length=radius*(i%2?1.75:1.47);
    const tip=[cx+Math.cos(angle)*length,cy+Math.sin(angle)*length];
    sun.arc(cx,cy,radius,previous,angle-.035);
    sun.lineTo(...tip);
    previous=angle+.035;
    sun.lineTo(cx+Math.cos(previous)*radius,cy+Math.sin(previous)*radius);
  }
  sun.arc(cx,cy,radius,previous,start+2*Math.PI);
  sun.closePath();
  ctx.beginPath();ctx.moveTo(left,top);ctx.lineTo(right,top);ctx.lineTo(right,base);
  ctx.lineTo(cx,peak);ctx.lineTo(left,base);ctx.closePath();ctx.clip();
  // An opaque tint makes the disc and every ray one continuous surface.
  ctx.fillStyle='#f0ecc3';
  ctx.fill(sun);
  ctx.restore();
}
