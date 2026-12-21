// Declarative configuration for a single standalone 3D pop-up greeting card.
// Edit the fields below for each generated card (no editor UI required!).

export const CARD_CONFIG = {
  title: '3D 立体圣诞贺卡',
  heading: '爱你的人寄来一张圣诞贺卡',

  // Inner card gold-foil letterpress greeting
  greeting: {
    recipient: '',                // e.g. 'Cindy' -> renders "Dear Cindy"
    message: 'Merry Christmas',   // Supports English & Chinese
  },

  // Gold-foil cover frame (3 bundled options: frame_stripe.png, frame_lattice.png, frame_blue.png)
  cover: {
    frameSrc: './assets/covers/frame_stripe.png',
    windowBox: [0.227, 0.220, 0.773, 0.799],
    focalY: 0.50,
  },

  // Background music (3 bundled tracks: deck_the_halls.m4a, we_wish_you.m4a, jingle_bells_song.m4a)
  // Plays ONLY when the recipient opens/lifts the card cover (silent during envelope unsealing).
  music: {
    name: 'Deck the Halls',
    src: './assets/music/deck_the_halls.m4a',
  },

  // 3D Pop-Up Scene definition (passed directly to mountTemplatePopUp)
  scene: {
    id: 'custom',
    feastCoverMotifs: true, // Fixed olive-green + gold-foil double pinstripe inner border
    assets: {
      wall: './assets/scene/backwall.png',
      floor: './assets/scene/floor.png',
      cover: './assets/scene/original.jpg',
    },
    coverTheme: {
      bg: '#f7f1e3',
      stripeA: '#b8382c',
      stripeB: '#496b3d',
      gold: '#c29242',
    },
    // Mandatory 1 Hero 3D Volumetric Centerpiece (building / table / sofa)
    // building: {
    //   pos: [0, 0, -1.56],
    //   width: 2.38,
    //   height: 1.76,
    //   depth: 0.48,
    //   frontTex: './assets/scene/hero_front.png',
    //   sideTex: './assets/scene/hero_side.png',
    //   roofTex: './assets/scene/hero_top.png',
    //   rooftopItems: [],
    // },
    standees: [
      // { src: './assets/scene/prop.png', height: 1.8, pos: [0, 0, 0], stackLayer: 1, thickness: 0.032, restRotY: 0.2 },
    ],
  },
};
