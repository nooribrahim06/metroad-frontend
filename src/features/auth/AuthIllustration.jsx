export function AuthIllustration() {
  return (
    <svg className="auth-art__svg" viewBox="0 0 640 480" fill="none" aria-hidden="true" focusable="false">
      {/* Monitor and code workspace */}
      <g className="auth-art__reveal auth-art__reveal--workspace" transform="translate(-42 0)">
      <rect x="42" y="132" width="207" height="184" rx="12" fill="#52152f" />
      <rect x="48" y="138" width="195" height="171" rx="9" fill="#fffafb" />
      <path d="M48 147a9 9 0 0 1 9-9h177a9 9 0 0 1 9 9v20H48z" fill="#a32143" />
      <circle cx="66" cy="153" r="4" fill="#fff3f6" /><circle cx="80" cy="153" r="4" fill="#f3c5d0" /><circle cx="94" cy="153" r="4" fill="#f3c5d0" />
      <rect x="61" y="181" width="49" height="91" rx="7" fill="#fae9ee" />
      <text x="68" y="211" fill="#a32143" fontSize="18" fontWeight="700" fontFamily="ui-monospace, monospace">&lt;/&gt;</text>
      <path d="M69 224h33m-33 10h28m-28 10h23" stroke="#7d1d3a" strokeWidth="4" strokeLinecap="round" />
      <text x="119" y="198" fill="#7d1d3a" fontSize="17" fontFamily="ui-monospace, monospace">const path =</text>
      <text x="119" y="216" fill="#bd526f" fontSize="17" fontFamily="ui-monospace, monospace">'frontend';</text>
      <text x="119" y="239" fill="#7d1d3a" fontSize="17" fontFamily="ui-monospace, monospace">learn();</text>
      <text x="119" y="257" fill="#bd526f" fontSize="17" fontFamily="ui-monospace, monospace">save();</text>
      <text x="119" y="275" fill="#7d1d3a" fontSize="17" fontFamily="ui-monospace, monospace">return true;</text>
      <path d="M137 316h20l9 52h-38z" fill="#fffafb" stroke="#7d1d3a" strokeWidth="4" strokeLinejoin="round" />
      <path d="M106 370h83l18 11H90z" fill="#fffafb" stroke="#7d1d3a" strokeWidth="4" strokeLinejoin="round" />
      <path d="M88 382h194" stroke="#54142d" strokeWidth="12" strokeLinecap="round" />
      <path d="M176 366h56l7 7h-63z" fill="#d97691" stroke="#7d1d3a" strokeWidth="3" strokeLinejoin="round" />
      <path d="M179 366v-5h7v5m4 0v-5h7v5m4 0v-5h7v5m4 0v-5h7v5m4 0v-5h7v5" stroke="#7d1d3a" strokeWidth="2" />
      </g>

      {/* Roadmap with three milestones */}
      <g transform="translate(-20 0)">
      <path className="auth-art__road-base" pathLength="1" d="M270 300h91c28 0 42-15 42-38s-16-38-42-38h-35c-28 0-44-17-44-40s16-41 44-41h152" stroke="#e8a6b6" strokeWidth="18" strokeLinecap="round" />
      <path className="auth-art__road-progress" pathLength="1" d="M270 300h91c28 0 42-15 42-38s-16-38-42-38h-35c-28 0-44-17-44-40s16-41 44-41h152" stroke="#7d1d3a" strokeWidth="3" strokeLinecap="round" />
      <g className="auth-art__reveal auth-art__reveal--milestones" stroke="#7d1d3a" strokeWidth="3">
        <circle cx="270" cy="300" r="12" fill="#d97691" />
        <circle cx="371" cy="300" r="12" fill="#a32143" />
        <circle cx="361" cy="224" r="12" fill="#a32143" />
        <circle cx="282" cy="184" r="12" fill="#d97691" />
        <circle cx="417" cy="143" r="12" fill="#d97691" />
        <circle cx="478" cy="143" r="12" fill="#a32143" />
      </g>
      <g className="auth-art__reveal auth-art__reveal--flag">
        <path d="M478 143V76" stroke="#54142d" strokeWidth="5" strokeLinecap="round" />
        <path d="M481 79h38l-10 13 10 13h-38z" fill="#a32143" />
      </g>
      <g className="auth-art__reveal auth-art__reveal--labels">
      <rect x="226" y="324" width="88" height="28" rx="14" fill="#f3c5d0" />
      <text x="270" y="343" textAnchor="middle" fill="#54142d" fontSize="15" fontFamily="Arial, sans-serif">Step 1 ✓</text>
      <rect x="331" y="104" width="90" height="28" rx="14" fill="#f3c5d0" />
      <text x="342" y="123" fill="#54142d" fontSize="15" fontFamily="Arial, sans-serif">Step 2 ✓</text>
      <rect x="433" y="163" width="90" height="28" rx="14" fill="#f3c5d0" />
      <text x="444" y="182" fill="#54142d" fontSize="15" fontFamily="Arial, sans-serif">Step 3 ✓</text>
      </g>
      </g>

      {/* Career growth chart */}
      <g className="auth-art__reveal auth-art__reveal--chart" transform="translate(25 0)">
      <path d="M475 366h135" stroke="#54142d" strokeWidth="3" strokeLinecap="round" />
      <rect className="auth-art__bar auth-art__bar--one" x="488" y="326" width="19" height="40" rx="3" fill="#e6a4b5" />
      <rect className="auth-art__bar auth-art__bar--two" x="515" y="298" width="19" height="68" rx="3" fill="#d47f94" />
      <rect className="auth-art__bar auth-art__bar--three" x="542" y="267" width="19" height="99" rx="3" fill="#b32650" />
      <rect className="auth-art__bar auth-art__bar--four" x="569" y="231" width="19" height="135" rx="3" fill="#7d1d3a" />
      <text x="551.5" y="323" textAnchor="middle" fill="#fffafb" fontSize="15" fontWeight="700" fontFamily="Arial, sans-serif">$</text>
      <path d="M489 311h17M516 287h17M543 259h17M570 223h17" stroke="#a32143" strokeWidth="4" strokeLinecap="round" />
      </g>

      {/* Small decorative accents */}
      <g className="auth-art__reveal auth-art__reveal--sparkles">
      <path d="m292 104 4 9 9 2-7 6 2 9-8-5-8 5 2-9-7-6 9-2zM548 111l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#d47f94" />
      <path d="M229 205c3 7 5 9 12 12-7 3-9 5-12 12-3-7-5-9-12-12 7-3 9-5 12-12zm251 10c3 6 5 8 11 10-6 3-8 5-11 11-3-6-5-8-11-11 6-2 8-4 11-10z" fill="#d97691" />
      <circle cx="262" cy="117" r="4" fill="#7d1d3a" /><circle cx="435" cy="113" r="4" fill="#d97691" /><circle cx="450" cy="113" r="4" fill="#a32143" />
      <circle cx="453" cy="203" r="4" fill="#d97691" /><circle cx="465" cy="218" r="4" fill="#7d1d3a" />
      <circle cx="232" cy="255" r="3.5" fill="#a32143" /><circle cx="242" cy="268" r="3" fill="#e6a4b5" />
      <circle cx="481" cy="247" r="3.5" fill="#a32143" /><circle cx="471" cy="260" r="3" fill="#e6a4b5" />
      </g>
    </svg>
  );
}
