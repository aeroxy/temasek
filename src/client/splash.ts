import {requestExpandedMode} from '@devvit/web/client'

const playBtn = document.getElementById('play-btn') as HTMLButtonElement
playBtn.addEventListener('click', ev => requestExpandedMode(ev, 'game'))
