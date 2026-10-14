import { forwardRef } from 'react'
import '../styles/trashbin.css'

/* TrashBin — a clickable trash-can button on the home scene.

   The artwork is split into two PNGs on the *same* 514×698 canvas so they stack
   pixel-perfectly: `trashbin-body.png` (the striped can) defines the box and
   `trashbin-lid.png` (the handled lid) is overlaid on top. Motion is CSS (see
   styles/trashbin.css) — no GIF — and honors prefers-reduced-motion:
     • idle  → a gentle periodic lid bob that reads as "I'm clickable"
     • hover / keyboard focus → the lid swings open and shut, looping (opening
       animation only — no objects)
     • active (press) → the lid flips fully open

   Without an `onClick` it renders as a plain <div>, not a button: on the home
   scene the bin is scenery (it's where the crumpled note lands), and a button
   that does nothing would still take keyboard focus and announce itself as
   actionable. The hover animation is CSS, so it works either way. */

/**
 * @param {number|string} [size]  width (px number or any CSS length). Omit to size via CSS/class.
 * @param {() => void} [onClick]   click handler. Omit for a decorative (non-focusable) bin.
 * @param {string} [label]         accessible label, used only when it's a button (default "Trash")
 * @param {string} [className]     extra classes
 * @param {object} [style]         extra inline styles (merged after width)
 */
const TrashBin = forwardRef(function TrashBin(
  { size, onClick, label = 'Trash', className = '', style, ...rest },
  ref,
) {
  const mergedStyle = {
    ...(size != null ? { width: typeof size === 'number' ? `${size}px` : size } : null),
    ...style,
  }
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      ref={ref}
      className={`trashbin ${className}`}
      style={mergedStyle}
      {...(onClick
        ? { type: 'button', onClick, 'aria-label': label }
        : { 'aria-hidden': 'true' })}
      {...rest}
    >
      {/* body sizes the box; lid overlays it and does the moving */}
      <img className="trashbin-body" src="/images/trashbin/trashbin-body.png" alt="" draggable="false" />
      <img className="trashbin-lid" src="/images/trashbin/trashbin-lid.png" alt="" draggable="false" />
    </Tag>
  )
})

export default TrashBin
