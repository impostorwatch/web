// The pages work without this file. It adds two things.
(function () {
  "use strict";

  // 1. Say so when results are old. A saved page cannot know today's date.
  var checked = document.querySelector("[data-checked-at]");
  var days = Math.floor((Date.now() - Date.parse(checked.dataset.checkedAt)) / 86400000);
  if (days > Number(checked.dataset.oldAfterDays)) {
    var old = document.createElement("p");
    old.className = "old";
    old.textContent = "These results are " + days + " days old. Things may have changed since then.";
    checked.after(old);
  }

  // 3. Copy an official package's install command. The button stays hidden without JS.
  document.querySelectorAll("[data-copy]").forEach(function (button) {
    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") return;
    var status = button.nextElementSibling;
    button.hidden = false;
    button.addEventListener("click", function () {
      var cmd = button.dataset.copy;
      navigator.clipboard.writeText(cmd).then(
        function () {
          if (status) status.textContent = "Copied " + cmd;
        },
        function () {
          if (status) status.textContent = "Could not copy. Select the command above.";
        }
      );
    });
  });

  // 2. Search in a list. The box is hidden until the script runs.
  var box = document.querySelector("[data-search]");
  if (!box) return;
  var input = box.querySelector("input");
  var status = box.querySelector("[role=status]");
  var items = Array.from(document.querySelectorAll("[data-words]"));
  box.hidden = false;
  input.addEventListener("input", function () {
    var words = input.value.trim().toLowerCase();
    var shown = 0;
    items.forEach(function (item) {
      item.hidden = !item.dataset.words.toLowerCase().includes(words);
      if (!item.hidden) shown++;
    });
    status.textContent = words === "" ? "" : shown === 0 ? box.dataset.search : shown + " found";
  });
})();
