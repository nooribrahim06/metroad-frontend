import { exhibits } from './exhibits';

// The train, viaduct, skyline and signal are separate print layers so line changes
// can recolor the illustration and move the train without a video or image request.
function Carriage({ x, cab = false }) {
  return <g transform={`translate(${x} 0)`}>
    <path d={cab ? 'M0 0 H143 Q164 0 177 19 L201 65 Q204 78 188 78 H0Z' : 'M0 0 H146 Q152 0 152 8 V76 H0Z'} fill="#f9ebcc" stroke="var(--poster-ink)" strokeWidth="3"/>
    <path d={cab ? 'M0 44 H189 L201 65 H0Z' : 'M0 44 H152 V65 H0Z'} fill="var(--poster-ink)"/>
    <path d={cab ? 'M0 55 H195' : 'M0 55 H152'} stroke="var(--poster-accent)" strokeWidth="4"/>
    {[13,44,75,106].map(offset => <g key={offset}><rect x={offset} y="11" width="23" height="25" rx="4" fill="var(--poster-ink)"/><path d={`M${offset+3} 29l12 -14`} stroke="#f9ebcc" strokeOpacity=".45" strokeWidth="2"/></g>)}
    {cab && <path d="M142 11h10q9 0 15 10l9 17h-32Z" fill="var(--poster-ink)"/>}
    <path d="M14 78h116l-8 7H24Z" fill="var(--poster-ink)"/>
    {[30,116].map(offset => <circle key={offset} cx={offset} cy="80" r="7" fill="var(--poster-ink)"/>)}
  </g>;
}

function Skyline({ dark = false }) {
  const buildings = dark ? [[-22,65,105],[54,44,76],[110,74,115],[201,43,75],[275,62,89],[469,53,78],[555,68,97],[641,64,118]] : [[-10,70,146],[65,52,104],[125,48,151],[179,60,191],[249,62,131],[319,34,174],[360,49,143],[475,57,159],[542,47,192],[595,62,122],[664,42,155]];
  return <g fill="var(--poster-ink)" opacity={dark ? '.43' : '.19'}>{buildings.map(([x,w,h]) =>
    <g key={x}><path d={`M${x} 355v-${h}l${w*.28} -9h${w*.72}v${h+9}Z`}/>
      {[0,1,2,3].map(i=><path key={i} d={`M${x+7} ${358-h+12*i}h${w-14}`} stroke="var(--poster-tint)" strokeWidth="3"/>)}</g>
  )}</g>;
}

function DistrictLandmark({ slug }) {
  const ink='var(--poster-ink)';
  const paper='var(--poster-tint)';
  if (slug==='backend') return <g stroke={ink} strokeWidth="2.5" fill={paper}>
    {[0,1,2].map(i=><g key={i} transform={`translate(${190+i*58} ${125+i*12})`}>
      <path d="M0 4v96c0 13 52 13 52 0V4"/><ellipse cx="26" cy="4" rx="26" ry="8"/>
      {[24,48,72].map(y=><path key={y} d={`M0 ${y}c0 12 52 12 52 0`} fill="none"/>)}
    </g>)}</g>;
  if (slug==='devops') return <g stroke={ink} fill="none" strokeWidth="3">
    <path d="M226 248V79h10v169M185 93l46-32 118 32ZM185 93h164M227 79l9 20-9 18 9 18-9 18 9 18-9 18 9 18M318 93v34l-13 15h25l-12-15"/>
    <rect x="292" y="142" width="51" height="20" fill={paper}/>
    {[299,307,315,323,331].map(x=><path key={x} d={`M${x} 145v13`} strokeWidth="1"/>)}
    </g>;
  if (slug==='ai') return <g stroke={ink} strokeWidth="3" fill={paper}>
    <path d="M202 245l24-58h9l30 58ZM183 146q10 68 77 47Z"/>
    <path d="M183 146l77 47-19-49-13 30ZM242 144l10-17" fill="none"/>
    <g fill="none" strokeWidth="2"><path d="M255 121q12 0 16 12M257 111q20 0 26 20M259 101q27 0 35 27"/></g>
    </g>;
  return null;
}

export function TransitPoster({ slug, onRide }) {
  const exhibit = exhibits[slug];
  return <figure className="transit-poster" style={{'--poster-ink':exhibit.ink,'--poster-tint':exhibit.tint,'--poster-accent':exhibit.accent}}>
    <div className="poster-frame">
      <div className="poster-edition"><span>DevAtlas Transit</span><span>Career network</span></div>
      <h2>{exhibit.poster}</h2>
      <svg viewBox="0 0 700 412" className="transit-art" aria-hidden="true">
        <defs>
          <pattern id="atlas-sunprint" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 1h5" stroke="var(--poster-tint)" strokeWidth="1.25"/></pattern>
          <pattern id="atlas-halftone" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".85" fill="var(--poster-ink)"/></pattern>
        </defs>
        <circle cx="480" cy="119" r="101" fill="var(--poster-accent)"/><circle cx="480" cy="119" r="101" fill="url(#atlas-sunprint)"/>
        <g opacity=".5" fill="none" stroke="var(--poster-ink)" strokeWidth="1.5"><path d="M-20 91q160 80 312 0t295-7 150-2M-20 99q160 80 312 0t295-7 150-2"/><path d="M99 75v117m0-83 7-9m-18 4h24M600 61v129m-12-109h26"/></g>
        <Skyline/><Skyline dark/><DistrictLandmark slug={slug}/>
        <g transform="rotate(-10 350 270)">
          <path d="M-70 293h830v173H-70Z" fill="var(--poster-ink)"/>
          {[-70,65,200,335,470,605].map(x=><path key={x} d={`M${x} 448v-68a57 57 0 0 1 114 0v68Z`} fill="var(--poster-tint)"/>)}
          <path d="M-64 292h830v13H-64Z" fill="var(--poster-accent)"/><path d="M-65 307h830m-830 11h830" stroke="var(--poster-tint)" strokeWidth="3"/>
          <g key={slug} className="poster-train" transform="translate(30 206)"><Carriage x={0}/><Carriage x={154}/><Carriage x={308} cab/></g>
        </g>
        <path d="M0 375q90-21 154 37H0ZM584 412q39-43 116-39v39Z" fill="url(#atlas-halftone)"/>
      </svg>
      <div className="poster-strip"><span>{exhibit.code} / {exhibit.subject}</span><button onClick={onRide}>Visit station <span aria-hidden="true">↗</span></button></div>
    </div>
  </figure>;
}

