/// <reference lib="webworker" />
// One worker file for both 3D pieces, the homepage dot field and the device arrangements, so
// three.js is bundled and downloaded once and stays cached from page to page. Each piece still
// starts its own worker from this file, named for the job it does
import { onHeroMessage } from './hero-canvas.worker'
import { onDeviceMessage } from './device-scene/model.worker'

self.onmessage = (self.name === 'hero' ? onHeroMessage : onDeviceMessage) as (e: MessageEvent) => void
