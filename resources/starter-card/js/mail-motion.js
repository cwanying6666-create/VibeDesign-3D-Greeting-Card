import gsap from 'gsap';

const sealed = { tilt: 0, lift: 0, gap: 0, flap: 1, wax: 1, press: 1, tool: 0, peel: 0 };
const loose = { ...sealed, gap: 20, flap: 0, wax: 0, press: 0 };

// Measure both objects in the pocket's local coordinates, including during the tilt.
function pose(env, card, p) {
  const {root, closedFlapY, sealGroup, stampTool, sealPosZ} = env;
  const sin = Math.sin(p.tilt), cos = Math.cos(p.tilt);
  root.visible = p.gap < loose.gap;
  root.rotation.x = card.rotation.x = p.tilt;
  const z = p.gap - p.lift;
  root.position.set(0, -sin*z, cos*z);
  const clearance = .044 * Math.min(1, (loose.gap-p.gap)/8);
  card.position.set(0, sin*p.lift + cos*clearance, -cos*p.lift + sin*clearance);
  env.setFlap(p.flap);

  sealGroup.visible = p.wax > .001;
  env.waxPivot.rotation.x = -.22 * p.peel;
  const radius = p.wax*(.69+.31*p.press);
  sealGroup.scale.set(radius, p.wax*(1.4-.4*p.press), radius);
  env.sealEmblem.visible = p.press > .85;
  env.blank.visible = !env.sealEmblem.visible || !env.sealEmblem.children.length;

  stampTool.visible = p.tool > 0;
  const away = 1-p.tool;
  stampTool.position.set(10*away*away, closedFlapY+.075+.145*(1-p.press)+4*away, sealPosZ+.55*away);
  stampTool.rotation.set(-.22*away, .055*p.press, -.86*away);
}

export function showSealed(env, card) {
  pose(env, card, sealed);
  card.visible = false;
}

export function mailMotion({env, card, packing, opening, fold, camera, upright, desk,
  finished, rest, lighting, onCover, onComplete}) {
  const p = {...(packing ? loose : sealed), opening};
  const apply = () => {
    pose(env, card, p);
    fold(p.opening);
  };
  card.visible = true;
  apply();
  const tl = gsap.timeline({
    defaults: {ease:'power2.inOut'},
    onUpdate: apply,
    onComplete() {
      if (packing) showSealed(env, card);
      onComplete();
    },
  });
  if (packing) {
    const start = opening > .02 ? .54 : 0;
    tl.to(lighting, {lamp:0, duration:start+.1}, 0)
      .to(p, {opening:0, duration:start+.1}, 0)
      .to(camera, {...upright, duration:start+.81}, 0)
      .to(p, {tilt:1.19, lift:1.46, duration:.89}, start)
      // A single continuous stroke from offscreen to fully seated.
      .to(p, {gap:0, duration:1.72, ease:'power1.out'}, start+.52)
      .to(p, {lift:-.97, duration:1.23, ease:'sine.inOut'}, start+1.01)
      .addLabel('close', start+2.24)
      .to(p, {flap:1, duration:.76, ease:'sine.inOut'}, 'close')
      .to(p, {tilt:0, lift:0, duration:1.05}, 'close+=.16')
      .to(camera, {...desk, duration:1.04}, 'close+=.08')
      .to(p, {wax:1, duration:.38, ease:'power2.out'}, 'close+=1.05')
      .to(p, {tool:1, duration:.84, ease:'power1.out'}, 'close+=1.02')
      .to(p, {press:1, duration:.16, ease:'power2.out'}, '>')
      .to(p, {tool:0, duration:.69, ease:'power1.in'}, '+=.22')
      .to(camera, {...finished, duration:.85}, '<+.04');
  } else {
    tl.to(camera, {...desk, duration:.45}, 0)
      .to(p, {peel:1, flap:.987, duration:.47, ease:'power1.in'}, .06)
      .addLabel('release', .53)
      .to(p, {peel:0, duration:.25, ease:'power2.out'}, 'release')
      .to(p, {flap:.91, duration:.15, ease:'power1.out'}, 'release')
      .to(p, {flap:0, duration:.95, ease:'sine.inOut'}, 'release+=.15')
      .to(camera, {...upright, duration:1.03}, 'release+=.03')
      .to(p, {tilt:1.19, lift:-1.25, duration:1.03}, 'release+=.06')
      .to(p, {gap:1.95, lift:.74, duration:.81, ease:'sine.inOut'}, 1.63)
      .to(p, {gap:loose.gap, duration:.92, ease:'power2.in'}, 2.52)
      .to(p, {tilt:0, lift:0, duration:.86}, 3.15)
      .to(camera, {...finished, duration:.86}, 3.04)
      .addLabel('read', onCover ? 4.1 : 3.98)
      // Set up the dim interior while the opaque cover is still closed.
      // Only removing a card from its envelope initiates the warm-up.
      .to(lighting, {glow:0, duration:.55}, 'read-=.6')
      .set(lighting, {lamp:1}, 'read')
      .to(lighting, {glow:1, duration:2.4, ease:'sine.inOut'}, 'read+=.35')
      .to(camera, {...rest, duration:1.05}, 'read')
      .to(p, {opening:1, duration:1.15, ease:'power2.out'}, 'read');
    if (onCover) tl.addPause('read-=.05', onCover);
  }
  return tl;
}
