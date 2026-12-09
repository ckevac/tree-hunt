/* Pip the Pinecone — the hunt's mascot, drawn as inline SVG */
(function () {
  function pipSvg(mood) {
    const cheer = mood === "cheer";
    const scales = [];
    for (let r = 0; r < 6; r++) {
      const y = 88 + r * 20;
      const n = r === 0 || r === 5 ? 3 : 4;
      const w = 22;
      const x0 = 100 - (n * w) / 2;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * w + (r % 2 ? 0 : 0);
        scales.push(`<path d="M${x} ${y} q${w / 2} 18 ${w} 0" fill="none" stroke="#5e3a1b" stroke-width="3" stroke-linecap="round"/>`);
      }
    }
    return `<svg viewBox="0 0 200 230" role="img" aria-label="Pip the Pinecone">
      <g class="bob">
        <ellipse cx="100" cy="222" rx="50" ry="6" fill="rgba(0,0,0,.12)"/>
        <ellipse cx="78" cy="208" rx="16" ry="9" fill="#5e3a1b"/>
        <ellipse cx="122" cy="208" rx="16" ry="9" fill="#5e3a1b"/>
        <path d="M50 140 Q30 150 26 168" stroke="#7a4a26" stroke-width="9" stroke-linecap="round" fill="none"/>
        <circle cx="25" cy="172" r="10" fill="#c0392b"/>
        <g class="arm-wave"><path d="M150 132 Q172 118 178 92" stroke="#7a4a26" stroke-width="9" stroke-linecap="round" fill="none"/><circle cx="179" cy="86" r="10" fill="#c0392b"/></g>
        <ellipse cx="100" cy="138" rx="58" ry="72" fill="#8a5a2b"/>
        ${scales.join("")}
        <ellipse cx="100" cy="124" rx="40" ry="32" fill="#d9a46b"/>
        <g class="eye"><circle cx="84" cy="116" r="11" fill="#fff"/><circle cx="86" cy="118" r="6" fill="#1d2a22"/><circle cx="88" cy="115" r="2" fill="#fff"/></g>
        <g class="eye"><circle cx="116" cy="116" r="11" fill="#fff"/><circle cx="118" cy="118" r="6" fill="#1d2a22"/><circle cx="120" cy="115" r="2" fill="#fff"/></g>
        <circle cx="72" cy="134" r="7" fill="#f08a7e" opacity=".75"/><circle cx="128" cy="134" r="7" fill="#f08a7e" opacity=".75"/>
        ${cheer ? `<path d="M86 134 Q100 156 114 134 Z" fill="#7a1f16"/><path d="M92 142 Q100 150 108 142" fill="#f08a7e"/>` : `<path d="M87 135 Q100 148 113 135" stroke="#1d2a22" stroke-width="4" fill="none" stroke-linecap="round"/>`}
        <path d="M100 68 Q82 40 60 46 Q78 54 100 70 Z" fill="#2e7048"/>
        <path d="M100 68 Q118 40 140 46 Q122 54 100 70 Z" fill="#2e7048"/>
        <path d="M100 68 Q98 38 104 26 Q110 46 100 70 Z" fill="#1f5132"/>
        <circle cx="94" cy="66" r="6" fill="#c0392b"/><circle cx="106" cy="64" r="6" fill="#c0392b"/><circle cx="100" cy="72" r="6" fill="#d6463a"/>
      </g></svg>`;
  }
  window.PipSvg = pipSvg;
})();
