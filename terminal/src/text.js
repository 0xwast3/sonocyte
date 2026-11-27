// every word the 3D panel and the footer show, in one place
export const TXT = {
  // callouts, in the order of the camera stations, then two on the levitator
  parts: [
    { name: 'Nucleus' }, { name: 'Ribosomes' }, { name: 'Rough ER' }, { name: 'Golgi body' },
    { name: 'Mitochondrion' }, { name: 'Membrane' }, { name: 'Emitter dome' }, { name: 'Node bead' }
  ],
  // the status line on the right of the footer, by loop time
  events: [
    [0, 'LEVITATOR · 40.0 kHz, the drop sits in node 0'],
    [0.4, 'SWEEP · colour runs down through the membrane'],
    [2.5, 'NUCLEUS · a gene opens, mRNA leaves by a pore'],
    [5, 'RIBOSOMES · forty of them read the same strand'],
    [7.5, 'ROUGH ER · the new chain threads into the lumen'],
    [10, 'GOLGI · the cis face takes the cargo in'],
    [12.5, 'MITOCHONDRION · the cristae turn sugar into ATP'],
    [15, 'MEMBRANE · a vesicle fuses and opens outward'],
    [17.5, 'ARRAY · phase shifts, the node walks right'],
    [19.6, 'ARRAY · two nodes back, the drop follows'],
    [21.3, 'ARRAY · one node right, home to node 0'],
    [22.5, 'NODE 0 · the drop settles, nothing touched it']
  ]
};
