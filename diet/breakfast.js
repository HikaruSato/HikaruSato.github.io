const portions = document.querySelector(".example fieldset");

function updateBreakfast() {
  const grams = Number(portions.querySelector("input:checked").value);
  // Grilled salmon (80 g), miso soup (160 g) and cooked rice (156 kcal per 100 g).
  const total = 136 + 56 + Math.round(grams * 156 / 100);
  document.getElementById("weight").textContent = grams + " g";
  document.querySelector(".example output").value = total + " kcal";
}

portions.addEventListener("change", updateBreakfast);
window.addEventListener("pageshow", updateBreakfast);
portions.hidden = false;
