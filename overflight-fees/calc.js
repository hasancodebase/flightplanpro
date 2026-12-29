(() => {
  const en = document.getElementById("ovf-en"), oc = document.getElementById("ovf-oc");
  const update = () => {
    const fee = (Math.max(0, +en.value || 0) * 61.75 + Math.max(0, +oc.value || 0) * 26.51) / 100;
    document.getElementById("ovf-out").textContent = "Estimated fee: US$" + fee.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  [en, oc].forEach((i) => i.addEventListener("input", update));
  update();
})();
