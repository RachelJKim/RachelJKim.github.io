// The character's placement from when it was part of the desk (Sep 2026), with the
// editor fields each piece exposed — kept in case it ever goes back on the desk (see
// components/HomeCharacter.jsx). Not used by the site. Lives here rather than in the
// component file so that file only exports a component (keeps React fast refresh working).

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
