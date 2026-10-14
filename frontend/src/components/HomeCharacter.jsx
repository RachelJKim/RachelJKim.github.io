import GooglyEye from './GooglyEye'
import '../styles/home-character.css'

/* HomeCharacter — the sketched monitor with googly eyes and its caption. It was
   lifted out of the desk when the home was rebuilt around the sticky-memo nav
   (Sep 2026), and came back (Oct 2026) as the first screen of the PHONE home: the
   character on its own, then a swipe down to the paper. The desk itself does not
   show it.

   On the old desk it was three separate scene elements (`character`,
   `eyeL`/`eyeR`, `caption`), each with its own entry in data/homeScene.js so they
   could be dragged at /?edit. ARCHIVED_LAYOUT below keeps the values they shipped
   with, in case it ever goes back on the desk. On the phone none of that applies:
   the character and caption stack in a column (see home-character.css) and only
   the eyes use their inline positions.

   The caption is deliberately NOT inside the character: the gap between the two
   was tuned by hand and wants to stay adjustable. Both are placed by the host
   scene, so this takes their styles as props rather than positioning itself.

   Usage (as it was in Home.jsx):

     <HomeCharacter
       ref={characterRef}
       characterStyle={{ '--x': …, '--y': …, '--w': … }}
       eyeLStyle={{ left: …, top: …, transform: … }}
       eyeRStyle={{ … }}
       eyeLSize={`${eL.sizeCqw}cqw`}
       eyeRSize={`${eR.sizeCqw}cqw`}
       captionStyle={{ '--x': …, '--y': …, '--font': … }}
     />
*/

export const ARCHIVED_LAYOUT = {
  character: { leftCqw: 23.7, topCqh: 61, widthCqw: 18.5 },
  eyeL: { leftCqw: -1.8, topCqw: 18.3, sizeCqw: 51, rot: 0 },
  eyeR: { leftCqw: 53.9, topCqw: 8.6, sizeCqw: 50.5, rot: 4 },
  caption: { leftCqw: 24.3, topCqh: 90.2, fontCqw: 1.7 },
}

export const ARCHIVED_FIELDS = {
  character: ['leftCqw', 'topCqh', 'widthCqw'],
  eyeL: ['leftCqw', 'topCqw', 'sizeCqw', 'rot'],
  eyeR: ['leftCqw', 'topCqw', 'sizeCqw', 'rot'],
  caption: ['leftCqw', 'topCqh', 'fontCqw'],
}

export default function HomeCharacter({
  ref,
  characterStyle,
  characterProps,
  eyeLStyle,
  eyeRStyle,
  eyeLSize = '51cqw',
  eyeRSize = '50.5cqw',
  eyeLProps,
  eyeRProps,
  captionStyle,
  captionProps,
  className = '',
  captionClassName = '',
}) {
  return (
    <>
      <div ref={ref} className={`hs-character ${className}`} style={characterStyle} {...characterProps}>
        <img className="hs-frame" src="/images/home/character-frame.png" alt="" draggable="false" />

        <GooglyEye className="hs-eye" size={eyeLSize} style={eyeLStyle} {...eyeLProps} />
        <GooglyEye className="hs-eye" size={eyeRSize} style={eyeRStyle} {...eyeRProps} />

        {/* Hover affordance — never was clickable */}
        <span className="hs-coming-soon" aria-hidden="true">coming soon</span>
      </div>

      <p className={`hs-caption ${captionClassName}`} style={captionStyle} {...captionProps}>
        {/* CSS swapped these: "ask me…" on desktop, "coming soon" in the phone layout. */}
        <span className="hs-caption-ask">ask me about rachel !</span>
        <span className="hs-caption-soon">coming soon</span>
      </p>
    </>
  )
}
