// Local WebGL renderer. Coordinates share the simulation's XY plane, Z is height.
window.createChessArena = function createChessArena() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl',{alpha:false,antialias:false,depth:true});
  if (!gl) return null;
  const program = gl.createProgram();
  function shader(type,source) {
    const sh=gl.createShader(type);
    gl.shaderSource(sh,source);
    gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);
    gl.deleteShader(sh);
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec3 position, tint;
    uniform vec3 eye;
    uniform vec4 lens;
    varying lowp vec3 rgb;
    void main(){
      vec3 v=position-eye;
      float z=dot(v.xy,lens.xy);
      float x=dot(v.xy,vec2(-lens.y,lens.x));
      gl_Position=vec4(x*lens.z,v.z*lens.w+0.04*z,1.001*z-0.8,z);
      rgb=mix(tint,vec3(.042,.023,.093),smoothstep(30.,480.,z)*.88);
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    varying lowp vec3 rgb;
    void main(){gl_FragColor=vec4(rgb,1.);}
  `);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const eye=gl.getUniformLocation(program,'eye'),lens=gl.getUniformLocation(program,'lens');
  const pos=gl.getAttribLocation(program,'position'),tint=gl.getAttribLocation(program,'tint');
  gl.enableVertexAttribArray(pos);
  gl.enableVertexAttribArray(tint);
  const scene=gl.createBuffer(), moving=gl.createBuffer();
  let data=new Float32Array(262144), n=0, revision=-1, sceneCount=0;
  let ox=0,oy=0,oz=0,c=1,s=0;
  function origin(x,y,z,a=0) {ox=x;oy=y;oz=z;c=Math.cos(a);s=Math.sin(a);}
  function vertex(x,y,z,col,k) {
    if(n+6>data.length){const larger=new Float32Array(data.length*2);larger.set(data);data=larger;}
    data[n++]=ox+x*c-y*s;data[n++]=oy+x*s+y*c;data[n++]=oz+z;
    data[n++]=(col>>16)*k/255;data[n++]=((col>>8)&255)*k/255;data[n++]=(col&255)*k/255;
  }
  function quad(a,b,d,e,col,k=1){
    vertex(...a,col,k);vertex(...b,col,k);vertex(...d,col,k);
    vertex(...a,col,k);vertex(...d,col,k);vertex(...e,col,k);
  }
  function box(x,y,z,w,h,l,col){
    const a=[x,y,z],b=[x+w,y,z],d=[x+w,y+h,z],e=[x,y+h,z];
    const A=[x,y,z+l],B=[x+w,y,z+l],D=[x+w,y+h,z+l],E=[x,y+h,z+l];
    quad(a,b,d,e,col,.45);quad(A,B,D,E,col,1.18);
    quad(a,b,B,A,col,.83);quad(b,d,D,B,col,.58);
    quad(d,e,E,D,col,.71);quad(e,a,A,E,col,.98);
  }
  // Surface of revolution for bevelled chess pieces, muzzle rings and projectiles.
  function turn(profile,col,segments=12,axis=false){
    for(let i=0;i<segments;i++){
      const a=i*2*Math.PI/segments,b=(i+1)*2*Math.PI/segments;
      const u=Math.cos(a),v=Math.sin(a),U=Math.cos(b),V=Math.sin(b);
      const pt=(r,h,x,y)=>axis?[h,r*x,r*y]:[r*x,r*y,h];
      for(let j=2;j<profile.length;j+=2){
        const r=profile[j-2],z=profile[j-1],R=profile[j],Z=profile[j+1];
        const light=.67+.33*Math.cos(a+1.7)+.4*(r-R)/Math.max(.1,Math.hypot(R-r,Z-z));
        quad(pt(r,z,u,v),pt(r,z,U,V),pt(R,Z,U,V),pt(R,Z,u,v),col,Math.max(.28,light));
      }
    }
  }
  function draw(buffer,upload){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    if(upload) gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,n),buffer===scene?gl.STATIC_DRAW:gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
    gl.vertexAttribPointer(tint,3,gl.FLOAT,false,24,12);
    gl.drawArrays(gl.TRIANGLES,0,buffer===scene?sceneCount:n/6);
    n=0;
  }
  const hex=x=>parseInt(x.slice(1),16);
  function room(map,wall,palette){
    const neon=hex(palette.wallTop),floor=hex(palette.t1);
    for(let y=0;y<map.length;y++)for(let x=0;x<map[y].length;x++){
      origin(x*24,y*24,0);
      if(!wall(x,y)){
        quad([0,0,0],[24,0,0],[24,24,0],[0,24,0],floor,(x+y)%2?.92:1.28);
        quad([0,0,30],[24,0,30],[24,24,30],[0,24,30],0x201a35,(x+y)%2?.6:.85);
        if((x+2*y)%5===0) box(4,11,29.65,16,1,.3,0x88efff);
        continue;
      }
      const cover=map[y][x]!=='#', high=cover?16:30;
      box(0,0,0,24,24,high,cover?0x465070:0x39304f);
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2,dx=Math.round(Math.cos(a)),dy=Math.round(Math.sin(a));
        if(wall(x+dx,y+dy)) continue;
        origin(x*24+12+12*dx,y*24+12+12*dy,0,a);
        box(0,-11,2,.25,22,high-4,cover?0x213748:0x19172d);
        box(.25,-9,4,.12,18,high-8,cover?0x36596a:floor);
        box(.4,-10,high-4,.1,20,.7,cover?0x48fbe7:neon);
        box(.3,-11,1.3,.1,22,.35,neon);
        if((x+y)%3===0) for(let k=0;k<3;k++)box(.45,-6,6+k*1.4,.1,12,.55,0x141224);
      }
    }
  }
  function piece(e,ally,lite){
    const type=e.type||e.pieceId;
    const body=e.flash>0?0xffffff:ally?0xffefd9:0x71618d;
    const trim=ally?0x39ffeb:e.telegraph>0?0xffef50:0xff2062;
    const sides=lite?8:14;
    turn([0,.12,7,.12,7,.18,0,.18],0x120b21,sides);
    turn([6,.2,6,1.5,5,2.5,4,3,2.5,6,2.3,9,4,10,4,11,0,11],body,sides);
    turn([6.1,1,6.1,1.7],trim,sides);
    turn([3,8.6,4,9.2,4,9.8],trim,sides);
    if(['knight','superknight','unicorn','archbishop'].includes(type)){
      box(-3,-2.3,10,5,4.6,6,body);box(-2,-2,13,7.5,4,3.3,body);
      for(const sign of [-1,1]){
        box(-2,sign*1.4-.45,16,.95,.9,2,body);
        box(1,sign*2.05-.2,14.6,1.35,.4,.8,trim);
      }
      if(type==='unicorn') box(2,-.45,16,1,.9,4,0xffcd58);
      if(type!=='knight') box(-4,-1,10.5,1.3,2,6,trim);
    }else if(['rook','chancellor','wfa'].includes(type)){
      turn([3.4,10,4.6,14,0,14],body,sides);
      for(let i=0;i<6;i++)box(3.6*Math.cos(i*1.047)-1,3.6*Math.sin(i*1.047)-1,14,2,2,2,body);
      if(type!=='rook')box(-.7,-.7,14,1.4,1.4,4,trim);
    }else{
      const tall=type==='bishop'||type==='king';
      turn([2,10,3.8,12,3.7,14,2.6,15.6,0,tall?19:16.6],body,sides);
      if(type==='king'){box(-.6,-.6,17,1.2,1.2,4,0xffcc42);box(-.6,-2,19,1.2,4,1,0xffcc42);}
      if(type==='queen'||type==='rose') for(let i=0;i<8;i++)box(3*Math.cos(i*.785)-.6,3*Math.sin(i*.785)-.6,15,1.2,1.2,i%2?2:4,type==='rose'?trim:0xffcf52);
      turn([3.88,12.7,3.88,13.5],trim,sides);
    }
    box(1,-1,7,6,2,1.9,0x282136);
    box(6,-1.1,7,1,2.2,2,trim);
    box(7,-.64,7.4,.3,1.28,1.2,0x120d23);
  }
  function weapon(p,accent,bob){
    const heavy=['rook','chancellor','knight','superknight'].includes(p.weaponId);
    const twin=['wfa','bishop','archbishop','rose'].includes(p.weaponId);
    const kick=p.recoil||0;
    origin(-kick*1.3,1.8+bob,-2.55+kick*.25-Math.sin(Math.PI*(p.reloading||0)/(p.reloadDur||1))*2);
    box(2,-.82,-1.3,5,1.64,2,0x373349);
    box(2.5,-.9,-.7,4.2,1.8,.7,0x887f9e);
    box(3,-.93,-.53,3.4,1.86,.14,accent);
    for(let i=0;i<5;i++)box(3+i*.6,-.7,.6,.32,1.4,.14,0x1c192c);
    box(4,-.36,.72,.45,.72,.24,accent);
    for(const dy of twin?[-.48,.48]:[0]){
      oy+=dy;
      const r=heavy?.83:twin?.44:.54;
      turn([r,6,r,9,r*.8,9.3,0,9.3],0x7f7898,10,true);
      turn([r+.05,8,r+.05,8.4],accent,10,true);
      if(p.muzzleFlash>0)turn([.3,9,1.2,10,0,13],0xffdf71,7,true);
      oy-=dy;
    }
  }
  return function render(frame){
    if(gl.isContextLost())return null;
    const {w,h,focal,angle,p,map,wall,palette,lite}=frame;
    const scale=lite?1:2;
    if(canvas.width!==w*scale||canvas.height!==h*scale){canvas.width=w*scale;canvas.height=h*scale;}
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(.035,.018,.09,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(eye,p.x,p.y,10+frame.bob);
    gl.uniform4f(lens,Math.cos(angle),Math.sin(angle),2*focal/w,2*focal/h);
    const changed=revision!==frame.revision;
    if(changed){room(map,wall,palette);sceneCount=n/6;revision=frame.revision;}
    draw(scene,changed);
    for(const e of frame.enemies){
      if(e.hp<=0) continue;
      origin(e.x,e.y,0,Math.atan2(p.y-e.y,p.x-e.x));
      piece(e,false,lite);
    }
    if(frame.peer){
      const e=frame.peer;origin(e.x,e.y,0,e.angle);piece(e,true,lite);
    }
    for(const b of frame.bullets){
      const hostile=b.team==='enemy',r=Math.min(1.45,.32+b.r*.21);
      origin(b.x,b.y,hostile?9:9.25,Math.atan2(b.vy,b.vx));
      const tint=hostile?0xff2143:hex(b.color);
      turn([0,-5,r*.65,-1,r,0,0,1.6],tint,6,true);
      turn([0,-.5,r*.8,.6,0,1.9],0xfff0a6,6,true);
      if(hostile)turn([0,-1.3,r,-1,0,-.7],0xff635b,6,true);
    }
    for(const hit of frame.sparkBursts){
      const age=frame.time-hit.t;
      for(let k=0;k<5;k++){
        const angle=k*2.4+hit.x;
        origin(hit.x+Math.cos(angle)*age*34,hit.y+Math.sin(angle)*age*34,
               9+age*(k*12-12)-170*age*age,angle);
        box(0,0,0,1.3,.22,.28,k%2?0xff9933:0xfff6b3);
      }
    }
    for(const item of frame.pickups){
      origin(item.x,item.y,0,frame.time*2);
      turn([0,3,3,6,0,9],0x43ffc7,5);
    }
    if(frame.chest&&!frame.chest.opened){
      origin(frame.chest.x,frame.chest.y,0);box(-4,-4,0,8,8,6,0xf79832);box(-4,-4,6,8,8,1,0xffde66);
    }
    for(const b of frame.beams){
      origin(b.x,b.y,7,b.angle);box(0,-.25,0,b.len,.5,.5,hex(b.color));
    }
    for(const ring of frame.rings){
      if(!ring)continue;
      origin(ring.x,ring.y,0);
      turn([ring.radius-1,.24,ring.radius,.24],ring.color,32);
    }
    draw(moving,true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(eye,0,0,0);
    gl.uniform4f(lens,1,0,1.32*h/w,1.32);
    weapon(p,hex(frame.accent),frame.bob);
    draw(moving,true);
    return canvas;
  };
};
