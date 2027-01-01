import { useState } from 'react'
import { tourProject } from '../ui/GuidedTour'
import { Live } from './Live'
export default function SampleBrief() {
  const [sample] = useState(() => tourProject().updated)
  return <Live initial={sample} exit={() => location.hash='home'} />
}
