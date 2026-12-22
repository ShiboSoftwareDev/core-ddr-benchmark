#pragma once

#include <algorithm>
#include <cmath>
#include <stdexcept>
#include <vector>

namespace tuning {

struct Section {
  int start, end;
  int forward, rise, outward, inward;
  double unit;
  int diagonalScale;
};
struct Bank {
  int corner, flat, spacing, lobes, depth;
  int span() const {
    return lobes * (4 * corner + flat) + (lobes - 1) * spacing;
  }
};

struct Change {
  double score = INFINITY;
  std::vector<int> path;
};

// Search outward from the middle of the available run. Each lobe returns
// to the original axis and ends with the original heading.
template <class IsClear>
bool place(const std::vector<int> &path, const Section &axis, const Bank &bank,
           IsClear clear, std::vector<int> &result) {
  const int first = axis.start + 2, last = axis.end - bank.span() - 2;
  const int middle = (first + last) / 2;
  std::vector<int> detour;
  for (int i = 0; i <= last - first; i++) {
    const int start = middle + (i % 2 ? (i + 1) / 2 : -i / 2);
    int cell = path[start];
    detour.clear();
    auto advance = [&](int direction, int steps) {
      for (int j = 0; j < steps; j++) {
        cell += direction;
        if (!clear(cell))
          return false;
        detour.push_back(cell);
      }
      return true;
    };
    bool ok = true;
    const int diagonal = bank.corner * axis.diagonalScale;
    for (int j = 0; j < bank.lobes && ok; j++) {
      ok = (!j || advance(axis.forward, bank.spacing)) &&
           advance(axis.outward, diagonal) && advance(axis.rise, bank.depth) &&
           advance(axis.outward, diagonal) &&
           advance(axis.forward, bank.flat) && advance(axis.inward, diagonal) &&
           advance(-axis.rise, bank.depth) && advance(axis.inward, diagonal);
    }
    if (!ok)
      continue;
    if (cell != path[start + bank.span()])
      throw std::logic_error("Tuning bank changed endpoint");
    result.assign(path.begin(), path.begin() + start + 1);
    result.insert(result.end(), detour.begin(), detour.end());
    result.insert(result.end(), path.begin() + start + bank.span() + 1,
                  path.end());
    return true;
  }
  return false;
}

struct Budget {
  double deficit, room, pitch;
};

// A 45-degree shoulder replaces one unit of straight line with a
// diagonal. Score the length deficit first, then the bank's footprint.
template <class IsClear>
void fit(const std::vector<int> &path, const Section &axis,
         const Budget &budget, Bank bank, IsClear clear, Change &best) {
  const double extra = 4 * axis.unit * bank.corner * (std::sqrt(2.) - 1);
  const double gainPerStep = 2 * axis.unit;
  const int desired =
      std::ceil((budget.deficit / bank.lobes - extra) / gainPerStep);
  const int allowed =
      std::floor((budget.room / bank.lobes - extra) / gainPerStep);
  for (bank.depth = std::min(desired, allowed); bank.depth >= 0; --bank.depth) {
    const double added = bank.lobes * (extra + gainPerStep * bank.depth);
    const double missing = std::max(0., budget.deficit - added);
    const double height = (2 * bank.corner + bank.depth) * axis.unit;
    const double score = missing * 1000 + height * 2 + bank.lobes * .32 +
                         .15 * std::abs(bank.corner - 2) +
                         .04 * std::abs(bank.flat - budget.pitch) +
                         .8 * (added - budget.deficit);
    if (score >= best.score)
      break;
    if (place(path, axis, bank, clear, best.path)) {
      best.score = score;
      break;
    }
  }
}

template <class IsClear>
void search(const std::vector<int> &path, const Section &axis,
            const Budget &budget, IsClear clear, Change &best) {
  // Bound the work per straight run independently of the size of the board.
  constexpr int maxLobes = 12;
  for (int corner : {2, 3, 1, 4}) {
    const int spacing = std::max(2, int(budget.pitch) - 2 * corner);
    for (int flat = spacing; flat <= spacing + 8; flat += 2) {
      const int period = 4 * corner + flat + spacing;
      const int capacity = (axis.end - axis.start - 4 + spacing) / period;
      for (int count = 1; count <= std::min(maxLobes, capacity); count++)
        fit(path, axis, budget, {corner, flat, spacing, count, 0}, clear, best);
    }
  }
}
} // namespace tuning
