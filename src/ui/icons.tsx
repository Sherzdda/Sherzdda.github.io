const P = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-6h4v6', stock: 'M3 15v-3l2.5-5h11L20 12l1 1v3h-2M3 15h2m4 1h6M7 17.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6m10 0a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6M5 11.5h14M12 7v4.5',
  installments: 'M4 6h16v14H4zM4 10h16M8 3v4m8-4v4m-8 7h3m2 0h3m-8 3h3', cash: 'M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M6 10v4m12-4v4', investors: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c.4-4 3-6 6.500-6s6 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.200M18 14.500c2 .8 3.200 2.700 3.500 5.500',
  expenses: 'M6 3h12v18l-2.500-1.800L13 21l-2.500-1.800L8 21l-2-1.500zM9.500 8h5m-5 4h5', gear: 'M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M12 2.500v3m0 13v3M2.500 12h3m13 0h3M5.300 5.300l2.100 2.100m9.200 9.200 2.100 2.100M5.300 18.700l2.100-2.100m9.200-9.200 2.100-2.100',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13M15.500 15.500 21 21', plus: 'M12 5v14M5 12h14', x: 'm6 6 12 12M18 6 6 18', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', phone: 'M5 4h4l1.500 5-2.500 1.500a12 12 0 0 0 5.500 5.500L15 13.500l5 1.500v4c0 .6-.4 1-1 1C10.700 20 4 13.300 4 5c0-.6.4-1 1-1',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9.500h.01', trash: 'M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5m4-5v5', edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', check: 'M4 12.500 9.500 18 20 6.500', warn: 'M12 4 2.500 20h19zM12 10v5m0 2.500v.01', down: 'M12 4v11m-5-4.500 5 5 5-5M4 20h16', up: 'M12 16V5m-5 4.500 5-5 5 5M4 20h16', print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z', sync: 'M20 11a8 8 0 0 0-14.500-3.500L4 9m0-4v4h4M4 13a8 8 0 0 0 14.500 3.500L20 15m0 4v-4h-4', out: 'M10 4H4v16h6M9 12h12m-4-4 4 4-4 4',
} as const
export type IconName = keyof typeof P
export const Icon = ({ n, s = 22, className }: { n: IconName; s?: number; className?: string }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={'shrink-0 ' + (className ?? '')}><path d={P[n]} /></svg>
)
