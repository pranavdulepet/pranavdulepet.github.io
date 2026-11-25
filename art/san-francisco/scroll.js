/* One native scroll document. The compositor samples two artwork layers and their
   precomputed drawing times; path tracing and pigment blending were baked at build time. */
(() => {
  'use strict';
  const root = document.getElementById('root');
  if (!root || !window.ResizeObserver) return;

  const asset = name => new URL(name, scriptURL).href;
  const scriptURL = document.currentScript.src;
  const world = document.createElement('div');
  world.className = 'sf-world';
  world.setAttribute('aria-hidden', 'true');
  world.innerHTML = `
    <div class="paper-layers">
      <img class="finished-ink" alt="" hidden>
      <img class="finished-wash" alt="" hidden>
    </div>
    <canvas class="sf-drawing" hidden></canvas>
    <div class="sf-poster"><img class="first-ink" alt=""></div>
    <div class="reading-light"></div>`;
  const rail = document.createElement('div');
  rail.className = 'sf-trail';
  rail.setAttribute('role', 'img');
  rail.setAttribute('aria-label', 'The Golden Gate Bridge in coastal fog, the Marin Headlands, a pilot boat and the rocky shore, in pencil and watercolor.');
  root.before(world);
  root.after(rail);

  const canvas = world.querySelector('canvas');
  const layers = world.querySelector('.paper-layers');
  const poster = world.querySelector('.sf-poster');
  const first = poster.querySelector('img');
  const pencil = layers.querySelector('.finished-ink');
  const wash = layers.querySelector('.finished-wash');
  const veil = world.querySelector('.reading-light');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const clamp=n=>Math.min(1,Math.max(0,n));
  const smooth=n=>n*n*(3-2*n);
  const mix=(a,b,t)=>a+(b-a)*t;
  const vertex=`attribute vec2 vertex; uniform vec4 bounds; varying vec2 paper;
    void main(){paper=vertex;vec2 point=bounds.xy+vertex*bounds.zw;
    gl_Position=vec4(point.x*2.-1.,1.-point.y*2.,0.,1.);}`;
  const fragment=`precision highp float;
    varying vec2 paper;uniform sampler2D pigment;uniform sampler2D graphite;uniform sampler2D arrival;
    uniform float progress;uniform float finished;uniform float firstPass;
    void main(){
      vec3 time=texture2D(arrival,paper).rgb;
      float pen=max(finished,smoothstep(time.r-.008,time.r+.004,firstPass+(1.-firstPass)*progress));
      float wet=max(finished,smoothstep(time.g-.013,time.g+.047,progress + time.b*.012));
      vec3 sketch=mix(vec3(240.,238.,230.)/255.,texture2D(graphite,paper).rgb,pen);
      gl_FragColor=vec4(mix(sketch,texture2D(pigment,paper).rgb,wet),1.);
    }`;
  function createPainter(gl, images) {
    const textureLimit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (images.some(img => Math.max(img.naturalWidth, img.naturalHeight) > textureLimit)) {
      throw Error('The drawing exceeds the texture size supported by this device.');
    }
    const compile=(type,source)=>{
      const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=compile(type,source);gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    const pos=gl.getAttribLocation(program,'vertex');
    gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
    images.forEach((img,unit)=>{
      const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      gl.uniform1i(gl.getUniformLocation(program,['pigment','graphite','arrival'][unit]),unit);
    });
    const region=gl.getUniformLocation(program,'bounds'),progress=gl.getUniformLocation(program,'progress');
    const finished=gl.getUniformLocation(program,'finished');
    gl.uniform1f(gl.getUniformLocation(program,'firstPass'),.175);
    gl.clearColor(240/255,238/255,230/255,1);
    return (x,y,w,h,p)=>{
      gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(region,x,y,w,h);gl.uniform1f(progress,p);
      gl.uniform1f(finished,p>.9999?1:0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    };
  }
  let paint=null, gl=null, images=null, width=1,height=1,content=1,extent=1;
  let pending=0, shown=-1, previous=0, assetsReady=false;
  let loadingDetails;
  let detailReadyTime = 0;
  function measure(){
    width=world.clientWidth;height=world.clientHeight;content=Math.max(height,root.offsetHeight);
    extent=Math.max(1,document.documentElement.scrollHeight-height);
    const dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(3400000/(width*height)));
    const w=Math.max(1,Math.round(width*dpr)),h=Math.max(1,Math.round(height*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    queue();
  }
  // The opening composition includes both bridge towers on portrait screens.
  // A short hold gives the suspender cables and red paint time to develop.
  function framing(p) {
    if (!reduce.matches) {
      const enter = smooth(clamp(p / .31));
      const descend = smooth(clamp((p - .37) / .63));
      const approach = smooth(clamp((p - .31) / .59));
      const wide = Math.max(width, height * .71);
      const close = Math.max(width * 1.12, height * 1.08);
      const w = mix(wide, close, approach), h = w * 1.5;
      const left = (width - w) * mix(.37, .51, approach);
      const opening = height * .70 - h * .283;
      const bridge = height * .10 - h * .180;
      const top = mix(mix(opening, bridge, enter), height - h, descend);
      return {left, top, w, h};
    }
    const reach=clamp((p-.18)/.82);
    const w=Math.max(width,height*1.02),h=w*1.5;
    const left=(width-w)*mix(.50,.535,smooth(reach));
    const skyline = .274;
    const start=.68*height-skyline*h,open=.105*height-.185*h;
    const rise=clamp(p/.31),travel=clamp((p-.31)/.69);
    const top=p<.31?mix(start,open,.20*rise+.80*smooth(rise)):mix(open,height-h,.43*travel+.57*smooth(travel));
    return {left, top, w, h};
  }
  function draw(now){
    pending=0;if(document.hidden)return;
    const y=Math.max(0,window.scrollY),target=clamp(y/extent);
    // Frame-time damping smooths small wheel steps without intercepting native scroll.
    const dt=Math.min(64,Math.max(1,now-previous));previous=now;
    if(shown<0||reduce.matches||Math.abs(target-shown)>.17)shown=target;
    else shown+=(target-shown)*(1-Math.exp(-dt/43));
    if(Math.abs(target-shown)<.00007)shown=target;
    const p=shown;
    const {left, top, w, h} = framing(p);
    const transform = `translate3d(${left}px, ${top}px, 0) scale(${w / 1024})`;
    const accelerated = !!paint && !reduce.matches;
    const handoff = smooth(clamp((now - detailReadyTime) / 160));
    const reveal = assetsReady && !reduce.matches ? smooth(clamp(p / .025)) * handoff : 0;
    first.style.width = w + 'px';
    first.style.height = h + 'px';
    first.style.transform = `translate(${left}px, ${top}px)`;
    if (accelerated && reveal > 0) {
      paint(left / width, top / height, w / width, h / height, p);
    } else if (assetsReady && !reduce.matches) {
      layers.style.transform = transform;
      const pen = clamp(p * 1.12 + .26);
      const color = clamp((p - .035) * 1.25 + .12);
      pencil.style.maskImage = `linear-gradient(#000 ${pen * 100}%, transparent ${pen * 100 + 7}%)`;
      wash.style.maskImage = `linear-gradient(#000 ${color * 100 - 11}%, transparent ${color * 100 + 6}%)`;
    }
    // Publish visibility in the same frame as its geometry, masks and first draw.
    canvas.hidden = !accelerated || reveal === 0;
    layers.hidden = accelerated || reveal === 0;
    poster.style.opacity = String(1 - reveal);
    world.dataset.renderer = accelerated ? 'gpu' : 'paper';
    world.dataset.ready = String(reduce.matches ? first.complete && first.naturalWidth > 0 : assetsReady);
    world.style.visibility = 'visible';
    const paperLight = 1 - smooth(clamp((y - (content - height * .63)) / (height * .82)));
    veil.style.opacity = String(paperLight * .80);
    if (shown !== target || (assetsReady && !reduce.matches && p > 0 && handoff < 1)) queue();
  }
  function queue(){if(!pending&&!document.hidden)pending=requestAnimationFrame(draw);}
  async function loadInto(img,name){
    img.decoding='async';img.src=asset(name);
    await img.decode();return img;
  }
  function plateSuffix() {
    const density = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3400000 / (width * height)));
    const detailWidth = Math.max(width * 1.12, height * 1.08) * density;
    return !navigator.connection?.saveData && detailWidth > 1640 ? '-hd.webp' : '.webp';
  }
  async function loadDetails(suffix) {
    try {
      await Promise.all([loadInto(wash, 'pigment' + suffix), loadInto(pencil, 'graphite' + suffix)]);
      await enableAcceleration();
      detailReadyTime = performance.now();
      assetsReady = true;
      pencil.hidden = wash.hidden = false;
      queue();
    } catch (error) {
      console.warn('Using the opening drawing.', error);
    }
  }
  function selectArtwork() {
    const suffix = plateSuffix();
    first.src = asset(reduce.matches ? 'pigment' + suffix : 'opening.webp');
    if (!reduce.matches && !loadingDetails) loadingDetails = loadDetails(suffix);
    else if (!reduce.matches && assetsReady && !paint) enableAcceleration();
    shown = -1;
    queue();
  }
  async function enableAcceleration(arrival=new Image()){
    if(paint||gl?.isContextLost()||reduce.matches)return;
    gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
    if(!gl)return;
    try{
      await loadInto(arrival,'arrival.webp');
      images=[wash,pencil,arrival];paint=createPainter(gl,images);
    }catch(error){paint=null;console.warn('Using the layered drawing.',error);}
    queue();
  }
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();paint=null;queue();});
  canvas.addEventListener('webglcontextrestored',()=>{try{if(images)paint=createPainter(gl,images);}finally{queue();}});
  reduce.addEventListener('change', selectArtwork);
  first.addEventListener('load', queue);
  addEventListener('scroll',queue,{passive:true});
  addEventListener('pageshow',()=>{shown=-1;measure();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(pending);pending=0;}else{shown=-1;measure();}});
  const ro=new ResizeObserver(measure);ro.observe(world);ro.observe(root);ro.observe(document.body);
  measure();selectArtwork();
})();
