// Run with Node 18+: node research/coactivation-regression.cjs
// Public corpus only; all delegates loaded deliberately to stress cross-domain precision.
// Captured source passages and adversarial controls; no private credentials needed.
const E=require('../Neural_Coactivation.user.js');
const catalog=require('./coactivation-sources.json');
const cases=[
  {
    "name": "Garden polysemy",
    "title": "Garden maintenance",
    "local": "The tree in the field has a branch with a ring of bark. A garden agent manages the flow of water.",
    "none": true
  },
  {
    "name": "Cooking polysemy",
    "title": "Cooking dinner",
    "local": "Add corn kernel to the bowl and mix until the sauce has a smooth texture. The base of the pan should be warm.",
    "none": true
  },
  {
    "name": "FPGA timing",
    "title": "Vivado timing report",
    "local": "Critical path, setup slack, clock skew, clock uncertainty, WNS and TNS after placement and routing.",
    "must": [
      "critical path",
      "clock skew",
      "worst negative slack"
    ],
    "not": [
      "setup()"
    ]
  },
  {
    "name": "STM32 acquisition",
    "title": "STM32 ADC driver",
    "local": "HAL ADC DMA circular mode with a timer trigger, NVIC interrupt and GPIO initialization.",
    "must": [
      "DMA circular mode",
      "timer-triggered ADC",
      "NVIC"
    ]
  },
  {
    "name": "OS context",
    "title": "Operating systems",
    "local": "Linux kernel schedules processes and handles virtual memory, page tables, system calls and interrupts.",
    "must": [
      "kernel",
      "page table",
      "virtual memory"
    ]
  },
  {
    "name": "DSP context",
    "title": "Digital signal processing",
    "local": "The finite impulse response filter has a convolution kernel and the frequency response depends on coefficients.",
    "must": [
      "finite impulse response filter",
      "frequency response"
    ]
  },
  {
    "name": "Prefix eigen",
    "title": "eigen",
    "local": "eigen",
    "manual": true,
    "must": [
      "eigenvalue",
      "eigenvector"
    ]
  },
  {
    "name": "Prefix backprop",
    "title": "backprop",
    "local": "backprop",
    "manual": true,
    "must": [
      "event-driven backpropagation"
    ]
  },
  {
    "name": "Acronym OS",
    "title": "OS",
    "local": "OS",
    "manual": true,
    "not": [
      "oscilloscope",
      "oscillator",
      "OSERDESE2"
    ]
  },
  {
    "name": "Exact LUT above variants",
    "title": "LUT",
    "local": "LUT",
    "manual": true,
    "first": "lookup table"
  },
  {
    "name": "Actual STA note",
    "title": "Static timing analysis and timing closure",
    "local": "\nVivado's STA engine models every timing path as:\n\n```\nData Arrival Time  = launch_clock_edge\n                   + clock_source_latency    (MMCM/PLL propagation)\n                   + clock_network_latency   (H-Tree to FF clock pin)\n                   + cell_delay_sum          (LUT + FF clock-to-Q)\n                   + net_delay_sum           (wire RC × routing hops)\n\nData Required Time = capture_clock_edge\n                   + clock_destination_latency\n                   + clock_network_latency\n                   - setup_time\n                   - clock_uncertainty       (jitter + skew margin)\n\nSetup Slack = Data Required Time - Data Arrival Time\n  ✓ Positive: timing met\n  ✗ Negative: timing violation (hold your design in reset until fixed)",
    "source": "Frontier.FPGAS_and_ASICs/Engineering/Timing.STA.md:8-26",
    "must": [
      "static timing analysis",
      "setup time",
      "net delay"
    ]
  },
  {
    "name": "Actual ASIC research",
    "title": "ASIC design, EDA and physical implementation",
    "local": "| Territory | Generative question |\n|---|---|\n| Physical design | Why can two netlists with identical logic produce radically different timing and area after placement and routing? |\n| Timing | How can inserting buffers make a long on-chip wire faster despite adding gates? |\n| Power | Why can a chip pass functional simulation yet fail when many gates switch together? |\n| Clocking | What makes a clock tree difficult to design when every register must see nearly the same edge? |\n| Verification | How can an electrically correct schematic fail DRC or LVS after layout? |\n| Architecture | When does a custom accelerator's memory traffic overwhelm its advantage in arithmetic throughput? |\n| Manufacturing | What evidence is needed before a routed GDS can reasonably be called tapeout-ready? |\n\n## 3. First discriminating experiment",
    "source": "Frontier.FPGAS_and_ASICs/Research/ASIC.Research.md:22-32",
    "must": [
      "layout versus schematic",
      "design rule checking",
      "GDSII"
    ]
  },
  {
    "name": "Actual MCU research",
    "title": "Microcontroller Maxxing — research landscape",
    "local": "| Flash and debug | How can an external computer program or inspect a chip whose CPU is not executing application firmware? | Use supported SWD and documented ROM bootloader where available; observe reset PC, image addresses and permitted readback. |\n| MMIO | Why can setting one register bit accidentally modify an unrelated bit? | Compare read-modify-write, STM32 BSRR-style atomic set/reset and write-one-to-clear semantics under controlled interference. Volatile is not atomicity. |\n| Clock tree and pin multiplexing | Why can correct GPIO or UART register writes produce no pin activity? | Bring up a selected peripheral from reset without HAL; remove clock, pin-mux and reset prerequisites individually. |\n| Interrupts | Why can an interrupt-driven receiver lose bytes when average CPU utilization is low? | Compare polling, ISR and DMA under bursts and higher-priority work; measure data loss and latency distribution. |\n| Hardware triggering | Can a chip produce a waveform and acquire samples without the CPU servicing each event? | STM32 timer → ADC → DMA with measured timing under CPU load, where supported. |\n| DMA and buffers | How can continuous samples arrive while software is busy consuming the previous batch? | Circular/double-buffered acquisition with sequence numbers, wraparound and deliberately delayed consumer. |\n| Cache and buses | Why can an STM32H7 DMA transfer complete while the CPU reads stale values? | Compare cache maintenance and supported non-cacheable placement; control alignment and transfer direction. |\n| RTOS | How can a high-priority task miss its deadline because a low-priority task holds a resource? | Three-task priority-inversion fixture with and without inheritance; trace deadline misses and blocking. |\n| Protocol/electrical boundary | Why can I2C remain stuck after a peripheral resets mid-transaction? | Use a voltage-compatible, open-drain owned fixture; observe bus traces, timeouts and supported recovery. |\n| Programmable I/O | Can a microcontroller implement a peripheral its manufacturer never provided? | RP2040 PIO + DMA logic analyzer; compare with CPU bit-banging under CPU load. |",
    "source": "Study.Microcontroller_Maxxing/Research.md:23-32",
    "must": [
      "write-one-to-clear",
      "ROM bootloader",
      "pin multiplexing"
    ]
  }
];
async function run(){
 const raw=async(repo,path)=>{const r=await fetch('https://raw.githubusercontent.com/JadanPoll/'+repo+'/main/'+path.split('/').map(encodeURIComponent).join('/'));if(!r.ok)throw Error(repo+'/'+path+': '+r.status);return r.json();};
 const jobs=catalog.sources.flatMap(s=>(s.glossaries||[]).map(path=>[s.repo,path]));
 const records=(await Promise.all(jobs.map(async ([repo,path])=>E.glossary(repo,path,await raw(repo,path))))).flat();
 const visited=new Set();
 async function delegate(r){if(!r||visited.has(r.key))return;visited.add(r.key);const data=await raw(r.repo,r.path);records.push(...E.glossary(r.repo,r.path,data,r.domain));await Promise.all(E.childDelegates(r,data).map(delegate));}
 await Promise.all(catalog.delegates.map(x=>delegate(E.parseDelegate(x))));
 const idx=E.build(records);let failed=0,required=0,recovered=0;
 for(const c of cases){const result=E.rank(idx,{local:c.local,broad:c.local,heading:c.title,title:c.title,section:'',overview:'',extraction:c.manual?'manual search':'semantic blocks'}),direct=result.direct.slice(0,10).map(x=>x.label),related=result.related.slice(0,10).map(x=>x.label),missing=(c.must||[]).filter(x=>!direct.includes(x)),unexpected=(c.not||[]).filter(x=>direct.includes(x)||related.includes(x));
 const ok=!missing.length&&!unexpected.length&&(!c.none||!direct.length&&!related.length)&&(!c.first||direct[0]===c.first);required+=(c.must||[]).length;recovered+=(c.must||[]).length-missing.length;failed+=!ok;console.log(JSON.stringify({case:c.name,ok,missing,unexpected,direct,related}));}
 console.log(JSON.stringify({records:records.length,cases:cases.length,failed,mustHitRecallAt10:required?recovered/required:null}));process.exitCode=failed?1:0;
}
run().catch(e=>{console.error(e);process.exitCode=1;});
