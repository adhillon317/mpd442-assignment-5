import type { ReactElement } from 'react';

const base = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

export const IconUpload = (): ReactElement => (<svg {...base}><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>);
export const IconCube = (): ReactElement => (<svg {...base}><path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" /><path d="m4 7.5 8 4.5 8-4.5" /><path d="M12 12v9" /></svg>);
export const IconX = (): ReactElement => (<svg {...base}><path d="M6 6l12 12M18 6 6 18" /></svg>);
export const IconCheck = (): ReactElement => (<svg {...base}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>);
export const IconAlert = (): ReactElement => (<svg {...base}><path d="M12 4 3 20h18L12 4Z" /><path d="M12 10v4" /><path d="M12 17.5v.01" /></svg>);
export const IconBlock = (): ReactElement => (<svg {...base}><circle cx="12" cy="12" r="8.5" /><path d="m6 6 12 12" /></svg>);
export const IconList = (): ReactElement => (<svg {...base} width={28} height={28}><path d="M8 6h12M8 12h12M8 18h12" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></svg>);
export const IconOctagon = (): ReactElement => (<svg {...base}><path d="M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7L8.5 3Z" /><path d="M8 12h8" /></svg>);
export const IconCircleCheck = (): ReactElement => (<svg {...base}><circle cx="12" cy="12" r="9" /><path d="m8 12.5 3 3 5-6" /></svg>);
export const IconDownload = (): ReactElement => (<svg {...base}><path d="M12 4v12" /><path d="m7 11 5 5 5-5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>);
