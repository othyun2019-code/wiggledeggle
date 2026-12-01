const basketButtons = document.querySelectorAll('[data-basket]');
const sortCar = document.querySelector('#sort-car');
const sortStatus = document.querySelector('#sort-status');
const colors = { red: '#bf3a34', blue: '#266bb8' };
const sortNames = { red: '빨간 자동차', blue: '파란 자동차' };
const sortSequence = ['red', 'blue', 'blue', 'red'];
const sortRestart = document.querySelector('#sort-restart');
const basketCapacity = 10;
let sortTurn = 0;
let sortAnimation;
const sortedCounts = { red: 0, blue: 0 };

function finishSortDrop(basket) {
  const color = basket.dataset.basket;
  const count = ++sortedCounts[color];
  const cars = basket.querySelector('.basket-cars');
  const car = document.createElement('span');
  car.className = 'basket-car';
  car.style.setProperty('--mini-paint', colors[color]);
  cars.append(car);
  const counter = basket.querySelector('.basket-count');
  counter.textContent = String(count);
  counter.hidden = false;
  if (sortedCounts.red === basketCapacity && sortedCounts.blue === basketCapacity) {
    sortCar.hidden = true;
    sortRestart.hidden = false;
    sortStatus.textContent = '빨강도 파랑도 10! 바구니를 다 채웠어요.';
    return;
  }
  do {
    sortTurn = (sortTurn + 1) % sortSequence.length;
  } while (sortedCounts[sortSequence[sortTurn]] === basketCapacity);
  showSortCar();
  sortStatus.textContent = '잘 넣었어요! 다음 자동차도 넣어 봐요.';
}

function showSortCar() {
  const sortColor = sortSequence[sortTurn];
  sortCar.style.setProperty('--car-paint', colors[sortColor]);
  sortCar.setAttribute('aria-label', sortNames[sortColor]);
}

sortRestart.addEventListener('click', () => {
  for (const basket of basketButtons) {
    sortedCounts[basket.dataset.basket] = 0;
    basket.querySelector('.basket-cars').replaceChildren();
    const counter = basket.querySelector('.basket-count');
    counter.textContent = '';
    counter.hidden = true;
  }
  sortTurn = 0;
  showSortCar();
  sortCar.hidden = false;
  sortRestart.hidden = true;
  sortStatus.textContent = '자동차를 같은 색 바구니에 넣어요.';
});

let drag;

function clearDrag() {
  if (!drag) return;
  const pointer = drag.pointer;
  drag = undefined;
  sortCar.classList.remove('dragging');
  for (const basket of basketButtons) basket.classList.remove('drop-target');
  if (sortCar.hasPointerCapture(pointer)) sortCar.releasePointerCapture(pointer);
}

function basketAt(x, y) {
  return Array.from(basketButtons).find(basket => {
    const rect = basket.getBoundingClientRect();
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  });
}

async function placeSortCar(basket, x = 0, y = 0) {
  const correct = basket?.dataset.basket === sortSequence[sortTurn];
  if (!correct) sortStatus.textContent = '자동차와 같은 색 바구니에 넣어봐요.';
  if (!sortCar.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    sortCar.style.transform = '';
    if (correct) finishSortDrop(basket);
    return;
  }

  const from = 'translate(' + x + 'px, ' + y + 'px)';
  const keyframes = [{ transform: from, opacity: 1 }];
  if (correct) {
    const car = sortCar.getBoundingClientRect();
    const bin = basket.querySelector('.basket-shape').getBoundingClientRect();
    const targetX = x + bin.left + (bin.width - car.width) / 2 - car.left;
    const targetY = y + bin.top + (bin.height - car.height) / 2 - car.top;
    keyframes.push(
      { transform: 'translate(' + targetX + 'px, ' + (targetY - 17) + 'px) scale(.42)', opacity: 1, offset: .68 },
      { transform: 'translate(' + targetX + 'px, ' + (targetY + 8) + 'px) scale(.2)', opacity: 0 }
    );
  } else {
    keyframes.push({ transform: 'translate(0, 0)', opacity: 1 });
  }
  const animation = sortCar.animate(keyframes, { duration: correct ? 350 : 220, easing: 'ease-out' });
  sortAnimation = animation;
  try {
    await animation.finished;
    if (correct) finishSortDrop(basket);
  } catch {
    // A canceled animation leaves the car ready to try again.
  } finally {
    if (sortAnimation === animation) {
      sortCar.style.transform = '';
      sortAnimation = undefined;
    }
  }
}

sortCar.addEventListener('pointerdown', event => {
  if (drag || sortAnimation || event.button !== 0) return;
  drag = { pointer: event.pointerId, startX: event.clientX, startY: event.clientY };
  sortCar.setPointerCapture(event.pointerId);
  sortCar.classList.add('dragging');
});

sortCar.addEventListener('pointermove', event => {
  if (drag?.pointer !== event.pointerId) return;
  const x = event.clientX - drag.startX;
  const y = event.clientY - drag.startY;
  sortCar.style.transform = 'translate(' + x + 'px, ' + y + 'px)';
  const target = basketAt(event.clientX, event.clientY);
  for (const basket of basketButtons) basket.classList.toggle('drop-target', basket === target);
});

sortCar.addEventListener('pointerup', event => {
  if (drag?.pointer !== event.pointerId) return;
  const x = event.clientX - drag.startX;
  const y = event.clientY - drag.startY;
  sortCar.style.transform = 'translate(' + x + 'px, ' + y + 'px)';
  const target = basketAt(event.clientX, event.clientY);
  clearDrag();
  void placeSortCar(target, x, y);
});

function cancelSortDrag(event) {
  if (drag?.pointer !== event.pointerId) return;
  clearDrag();
  sortCar.style.transform = '';
}

sortCar.addEventListener('pointercancel', cancelSortDrag);
sortCar.addEventListener('lostpointercapture', cancelSortDrag);

for (const basket of basketButtons) {
  basket.addEventListener('click', () => {
    if (!sortCar.hidden && !drag && !sortAnimation) void placeSortCar(basket);
  });
}

showSortCar();
document.addEventListener('contextmenu', event => {
  if (event.target.closest('#sort-panel')) event.preventDefault();
});
