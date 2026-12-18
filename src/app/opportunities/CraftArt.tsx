export function CraftArt({ title }: { title: string }) {
  const sleeve = /sleeve|ခွက်စွပ်/i.test(title)
  const coaster = /coaster|mats?\b|ခွက်အောက်ခံ|စားပွဲခင်း|အောက်ခံဖျာ/i.test(title)
  return (
    <svg aria-hidden="true" viewBox="0 0 320 220" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="220" fill={sleeve ? '#F3E9DA' : '#F9EED7'} />
      <circle cx="160" cy="110" r="101" fill="#FFFDF9" opacity=".32" />
      <ellipse cx="164" cy="185" rx="86" ry="9" fill="#3E2A1E" opacity=".1" />
      {sleeve ? [0,1].map(i => (
        <g key={i} transform={i ? 'translate(210 114) rotate(9)' : 'translate(111 104) rotate(-8)'}>
          <path d="M-47 -60H47L35 78H-35Z" fill="#FFFDF9"/>
          <rect x="-52" y="-69" width="104" height="14" rx="5" fill="#3E2A1E"/>
          <path d="M-48 -27H48L42 42H-42Z" fill={i ? '#E2BE88' : '#C99E52'}/>
          {Array.from({length: 7}, (_, row) => (
            <path key={row} d={'M-40 '+(row*9-22)+'l5 5 5 -5'.repeat(8)}
              stroke={i ? '#F9EED7' : '#F3E9DA'} strokeWidth="4" fill="none"/>
          ))}
        </g>
      )) : coaster ? [0,1].map(i => (
        <g key={i} transform={i ? 'translate(201 126)' : 'translate(119 93)'}>
          <circle r="73" fill={i ? '#86634E' : '#8C5E2A'}/>
          {[9,19,29,39,49,59,70].map(r => (
            <circle key={r} r={r} stroke={i ? '#ECCFA0' : '#F9EED7'} strokeWidth="8"
              strokeDasharray="3 7" strokeLinecap="round" fill="none"/>
          ))}
        </g>
      )) : (
        <g strokeLinecap="round">
          <path d="M75 177Q101 152 140 172T265 156" fill="none" stroke="#86634E" strokeWidth="5"/>
          <path d="M135 145L217 31Q232 20 229 39" stroke="#755744" strokeWidth="8" fill="none"/>
          <circle cx="151" cy="119" r="65" fill="#86634E"/>
          {[15,30,45,60].map(r => <ellipse key={r} cx="151" cy="119" rx={r} ry="64" transform="rotate(38 151 119)" stroke="#F9EED7" strokeWidth="5" fill="none"/>)}
        </g>
      )}
    </svg>
  )
}
