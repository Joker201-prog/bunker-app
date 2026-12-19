// Все линии нарисованы на общей сетке 24 × 24.
const paths={
 right:'M5 12h14m-6-6 6 6-6 6',back:'M19 12H5m6-6-6 6 6 6',next:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',close:'M5 5l14 14M19 5 5 19',plus:'M4 12h16M12 4v16',minus:'M5 12h14',arrow:'m5 17 13-13M7 4h11v11',
 enter:'M13 4h7v16h-7M3 12h12m-5-5 5 5-5 5',exit:'M10 4H4v16h6m-2-8h13m-5-5 5 5-5 5',
 house:'m3 11 9-8 9 8v9h-6v-6H9v6H3Z',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2q0-5 8-5t8 5v2',
 people:'M13 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM2 20v-1q0-5 7.5-5t7.5 5v1m-1-15q5 3 0 6m2 3q4 1 4 5v1',
 edit:'m4 16 12-12 4 4L8 20H4Z M13 7l4 4m-5 9h8',copy:'M8 8h12v13H8ZM4 16V4h12',
 menu:'M4 6h16M4 12h16M4 18h16',book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
 stack:'m12 3 10 5-10 5L2 8ZM2 12l10 5 10-5M2 16l10 5 10-5',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9c0-4 6-4 6 0 0 2-3 2-3 5m0 3v.1',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6M12 7v.3',
 tune:'M3 7h3m5 0h10M3 17h10m5 0h3m-10-10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
 wifi:'M2 8q10-9 20 0M5 12q7-6 14 0m-11 4q4-3 8 0m-4 4v-.25',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20Z',
 bot:'M5 7h14l2 2v9l-2 2H5l-2-2V9ZM12 7V3m-1 0h2M8 12v2m8-2v2m-6 3h4M1 12v3m22-3v3',
 share:'M18 8a3 3 0 1 1 0-6 3 3 0 1 1 0 6ZM6 15a3 3 0 1 1 0-6 3 3 0 1 1 0 6Zm12 7a3 3 0 1 1 0-6 3 3 0 1 1 0 6ZM8.5 10.5l7-4M8.5 13.5l7 4',
 cards:'M6 17 2 6l12-4 1 3M8 7h13v15H8zM12 11h5m-5 4h3',
 dossier:'M3 5h18v15H3ZM7 10a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0ZM6 16q3-5 6 0m2-6h4m-4 4h3',
 clock:'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9 1.5h6M12 8v5l3 2M18.5 6.5 21 4',
 timer:'M6 3h12M6 21h12M7 3v3c0 3 3 4 5 6-2 2-5 3-5 6v3m10-18v3c0 3-3 4-5 6 2 2 5 3 5 6v3',
 bolt:'M14 2 4 14h7l-1 8 10-13h-7Z',secure:'M4 4l8-2 8 2v7q0 7-8 11-8-4-8-11ZM8 11l3 3 5-5',
 check:'m4 12 5 5L20 6',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',list:'M9 5h12M9 12h12M9 19h12M3 5h1m-1 7h1m-1 7h1',
 home:'M2 17 12 3l10 14v4H2ZM8 21v-7h8v7',map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
 cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
 radio:'M9 21 12 11l3 10m-5-3h4M8 7Q5 10 8 13m8-6q3 3 0 6M5 4Q0 10 5 16M19 4q5 6 0 12m-7-7v1',
 warn:'M12 3 1.7 21h20.6L12 3ZM12 10v4m0 3v.2',
 wave:'M2 12h5l3-9 4 18 3-9h5',unlock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8-1m-4 8v3',
 lock:'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
 eye:'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 chat:'M3 4h18v13H10l-6 4v-4H3ZM7 9h10M7 13h6',send:'M3 4l19 8-19 8 3-8Zm3 8h10',
 vote:'M8 3h8v10H8ZM5 11l-3 5h20l-3-5M2 16v5h20v-5M11 7h2',note:'M5 4h14v12l-5 5H5Zm8 17v-6h6M8 8h7M8 12h4',
 report:'M4 20V4m0 16h17M9 16v-4m5 4V6m5 10V9',search:'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5',
 filters:'M3 5h18l-7 8v6l-4 2v-8Z',refresh:'M20 6v6h-6M4 18v-6h6m10 0a8 8 0 0 0-14-5m-2 5a8 8 0 0 0 14 5',
 signal:'M4 20v-3m5 3v-8m5 8V7m5 13V3',lost:'m3 3 18 18M2 8l3-2m4-2q7-1 13 4M5 12l4-2m5-1q3 1 5 3M8 16q4-3 8 0m-4 4v-.25',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',shrink:'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3',
 crown:'M3 6l5 4 4-6 4 6 5-4-2 11H5Zm2 14h14',
 play:'M7 3v18l14-9Z',seat:'M6 13V6q0-3 3-3h6q3 0 3 3v7M3 10l1 7h16l1-7M6 17v4m12-4v4M5 13h14',
 link:'M8 16l8-8M9 7l3-3a5.6 5.6 0 1 1 8 8l-3 3m-2 2-3 3a5.6 5.6 0 1 1-8-8l3-3',
 profession:'M3 7h18v13H3ZM8 7V4h8v3M3 12q9 3 18 0m-9 0v3',
 biology:'M6 2c0 12 12 8 12 20M18 2c0 12-12 8-12 20M7 5h10M9 9h6m-6 6h6m-8 4h10',
 health:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
 phobia:'M4 12a8 8 0 1 1 16 0c0 3-2 5-4 6v3H8v-3q-4-2-4-6Zm5 0v1m6-1v1m-3 5v3',
 character:'M4 5c6-3 10-3 16 0v6q0 7-8 11-8-4-8-11ZM8 9l2 1m6-1-2 1m-5 5q3 2 6 0',
 hobby:'M4 20C3 9 7 4 21 3c-1 13-6 17-17 17Zm0 0 11-11m-5 5h5m-5 0V9',
 fact:'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9Zm0 4h6',
 baggage:'M5 21V10a7 7 0 1 1 14 0v11ZM8 21v-7h8v7M9 9h6M3 14v5m18-5v5',
 special:'m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6ZM4 2v4M2 4h4',
 sun:'M2 18h20m-17-4a7 7 0 1 1 14 0M12 1v2M2 5l2 2m18-2-2 2M7 22h10',
 tools:'M4 6h16v13H4ZM9 10h6M12 6V3m-7 16v2m14-2v2',
 volume:'M3 9h4l5-5v16l-5-5H3ZM16 9q3 3 0 6m3-9q5 6 0 12',chatlog:'M3 4h18v16H3ZM7 9h10M7 13h7M7 17h4'
}
function I(k,size=21,extra=''){
 return `<svg class="ic ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]||paths.info}"/></svg>`
}
function brand(size=36){
 return `<svg width="${size}" height="${size}" viewBox="0 0 36 36" class="brand" fill="currentColor" aria-hidden="true"><path d="M1 27 15.4 3H21L6.5 27ZM10 27l12.5-21L35 27h-6L22.5 16 16 27ZM1 30h34v3H1z"/></svg>`
}
function wordmark(){
 return `<svg class="wordmark" role="img" aria-label="Убежище" viewBox="0 0 356 62" fill="currentColor" fill-rule="evenodd">
 <path d="M0 1h14l6 23h2l5-23h14L27 48l-8 8H5V44h10l1-4H11L0 1Z"/>
 <path d="M45 1h38v12H59v8h17l8 7v20l-8 8H45Zm14 31v12h11V32Z"/>
 <path d="M90 1h36v12h-22v9h18v11h-18v11h22v12H90Z"/>
 <path d="M130 1h15l8 21h4V1h14v21h4l8-21h15l-11 26 12 29h-15l-9-23h-4v23h-14V33h-4l-9 23h-15l12-29Z"/>
 <path d="M203 1h13v30l12-30h14v55h-13V26l-12 30h-14Z"/>
 <path d="M248 1h13v43h8V1h13v43h8V1h13v43h5v18h-12v-6h-48Z"/>
 <path d="M314 1h40v12h-26v9h21v11h-21v11h26v12h-40Z"/>
 </svg>`
}
export {I,brand}
