#include "tuning-bank.hpp"
#include <algorithm>
#include <array>
#include <climits>
#include <cmath>
#include <ctime>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <numeric>
#include <optional>
#include <queue>
#include <stdexcept>
#include <vector>
using namespace std;

struct TimingGroup {
  double skew, shortest, longest;
  vector<int> members;
};

struct Pin {
  double x, y;
  int l;
  string id;
  int cell;
  bool plated = false, joined = false;
};
struct Route {
  int pin;
  vector<int> path;
  bool planeDrop = false;
};
struct Net {
  string name;
  double w;
  int id, k;
  vector<Pin> pads;
  vector<Route> routes;
  bool toPlane = false;
  int misses = 0;
  int conflicts = 0;
  bool timed = false;
  optional<int> carrierLayer;
  double limit = INFINITY;
};
struct Pad {
  double x, y, w, h;
  int shape, mask, owner, hole;
  double rotation;
};
// A cell is a layer-major index. Drill cells follow the wire
// layers. The two occupancy grids distinguish permanent pads from negotiable
// routes.
class NegotiatedGrid {
  int profileCount;
  vector<double> width;
  vector<Net> nets;
  vector<TimingGroup> timingGroups;
  vector<Pad> pads;
  struct Boundary {
    double nx, ny, offset;
  };
  vector<Boundary> boundary;
  int columns, rows, layerArea, layerCount, wireCells, drillBase;
  double bx, by, tx, ty, ox, oy, step = .05;
  double gap, via, edge, holeGap;
  // Board coordinates are in mm (+X right, +Y up). Layer zero is the top.
  int at(double x, double y) {
    return int(round((x - ox) / step)) + columns * int(round((y - oy) / step));
  }
  double gridX(int a) { return ox + a % columns * step; }
  double gridY(int a) { return oy + (a % layerArea) / columns * step; }
  int dir[8];
  vector<int> padOwner;
  vector<unsigned short> occupancy;
  vector<short> noDrill;
  vector<bool> noPlaneContact;
  vector<unsigned short> drillOccupancy;
  vector<float> history, best;
  vector<int> parent;
  vector<unsigned> seen, tree;
  // Reaching the launch layer after two drills is a distinct search state.
  // Store only that layer, sharing the rest of the board with ordinary A*.
  vector<float> returnBest;
  vector<unsigned> returning;
  vector<int> prior;
  unsigned mark = 0, epoch = 0;
  vector<vector<vector<int>>> stencils;
  void readBoard() {
    double x, y;
    cin >> gap >> via >> edge >> holeGap;
    cin >> bx >> by >> tx >> ty >> x >> y;
    if (!(step > 0 && tx > bx && ty > by && layerCount >= 2 && edge >= step &&
          gap > 0 && via > 0 && holeGap >= 0))
      throw runtime_error("Invalid grid bounds, layer count or clearance");
    const double cells =
        (1 + (tx - bx) / step) * (1 + (ty - by) / step) * layerCount;
    if (cells > INT_MAX / 2)
      throw runtime_error("Board exceeds addressable grid");
    ox = x - floor((x - bx) / step) * step;
    oy = y - floor((y - by) / step) * step;
    columns = 1 + floor((tx - ox) / step);
    rows = 1 + floor((ty - oy) / step);
    layerArea = columns * rows;
    wireCells = layerArea * layerCount;
    drillBase = wireCells;
    int m;
    cin >> m;
    if (m <= 0)
      throw runtime_error("Missing nets");
    for (int id = 1; id <= m; id++) {
      Net n;
      int k;
      cin >> n.name >> n.w >> n.toPlane >> k;
      if (n.w <= 0 || k <= 0)
        throw runtime_error("Invalid net width or pin count");
      n.id = id;
      width.push_back(n.w);

      for (int j = 0; j < k; j++) {
        Pin p;
        cin >> p.x >> p.y >> p.l >> p.id;
        if (p.l != 0 && p.l != 1)
          throw runtime_error("Expected a surface pin");
        p.l *= (layerCount - 1);
        p.cell = at(p.x, p.y) + layerArea * p.l;
        if (p.x < bx || p.y < by || p.x > tx || p.y > ty || p.cell < 0 ||
            p.cell >= wireCells)
          throw runtime_error("Pad outside routing grid");
        n.pads.push_back(p);
      }
      nets.push_back(n);
    }
    sort(width.begin(), width.end());
    width.erase(unique(width.begin(), width.end()), width.end());
    profileCount = width.size();
    // Cover cell arrays and the quadratic clearance-stencil table before
    // allocating either. Reserve room for the search frontier and host.
    const double bytes = double(wireCells) * (24 + 6 * profileCount) +
                         32. * layerArea +
                         24. * (profileCount + 1) * (profileCount + 1);
    if (!profileCount || profileCount > 4096 || wireCells <= 0 ||
        bytes > 4. * 1024 * 1024 * 1024 ||
        wireCells > INT_MAX / (profileCount + 1))
      throw runtime_error("Grid exceeds memory budget");
    for (auto &n : nets)
      n.k = lower_bound(width.begin(), width.end(), n.w) - width.begin();
    stencils.resize(profileCount + 1, vector<vector<int>>(profileCount + 1));
    cin >> m;
    for (int i = 0; i < m; i++) {
      Pad o;
      cin >> o.x >> o.y >> o.w >> o.h >> o.shape >> o.rotation >> o.mask >>
          o.owner >> o.hole;
      if (o.owner > int(nets.size()) || o.mask < -layerCount || o.mask > 3)
        throw runtime_error("Invalid pad owner or layer mask");
      pads.push_back(o);
    }
    // Seed paths are accepted as one connected component per net.
    int count;
    cin >> count;
    if (count < 0)
      throw runtime_error("Negative record count");
    for (int i = 0; i < count; ++i) {
      int owner, pin;
      cin >> owner >> pin;
      nets.at(owner - 1).pads.at(pin).joined = true;
    }
    cin >> count;
    if (count < 0)
      throw runtime_error("Negative record count");
    for (int i = 0; i < count; ++i) {
      int size;
      auto &group = timingGroups.emplace_back();
      cin >> group.skew >> group.shortest >> group.longest >> size;
      if (group.shortest < 0)
        group.shortest = INFINITY;
      if (size < 0 || size > int(nets.size()) || group.skew < 0)
        throw runtime_error("Invalid timing group");
      group.members.resize(size);
      for (int &member : group.members) {
        cin >> member;
        auto &net = nets.at(member);
        net.timed = true;
        // Leave one minimum routing pitch in the budget for the snapped
        // endpoints.
        const double guard = min(width.front() + gap, group.skew / 2);
        net.limit = min(net.limit, group.shortest + group.skew - guard);
      }
    }
    int edges;
    if (!(cin >> edges) || edges < 3)
      throw runtime_error("Missing boundary");
    boundary.resize(edges);
    for (auto &line : boundary)
      if (!(cin >> line.nx >> line.ny >> line.offset))
        throw runtime_error("Incomplete boundary");
    cerr << "grid " << columns << " " << rows << " " << layerCount << " origin "
         << ox << " " << oy << "\n";
  }
  void setup() {
    int steps[] = {1,  columns + 1,  columns,  columns - 1,
                   -1, -columns - 1, -columns, -columns + 1};
    copy(steps, steps + 8, dir);
    padOwner.resize(size_t(wireCells) * profileCount);
    occupancy.resize(size_t(wireCells) * profileCount);
    noDrill.resize(layerArea);
    noPlaneContact.resize(layerArea);
    drillOccupancy.resize(layerArea);
    history.resize(wireCells + layerArea);
    seen.resize(wireCells);
    tree.resize(wireCells);
    parent.resize(wireCells);
    best.resize(wireCells);
    returnBest.resize(layerArea);
    returning.resize(layerArea);
    prior.resize(layerArea);
    for (int c = 0; c < layerArea; c++) {
      double x = gridX(c), y = gridY(c),
             d = min({x - bx, tx - x, y - by, ty - y});
      for (const auto &line : boundary)
        d = min(d, x * line.nx + y * line.ny - line.offset);
      if (d >= edge + max(via, width.back()) / 2)
        continue;
      if (d < edge + via / 2 - 1e-8)
        noDrill[c] = 1;
      for (int z = 0; z < layerCount; z++)
        for (int k = 0; k < profileCount; k++)
          if (d < edge + width[k] / 2 - 1e-8)
            padOwner[(c + layerArea * z) * profileCount + k] = -1;
    }
    for (auto &o : pads) {
      int r = ceil((hypot(o.w, o.h) / 2 + max(via, width.back()) / 2 +
                    max(gap, holeGap) + step) /
                   step);
      int pos = at(o.x, o.y);
      if (o.mask == 3 && o.owner > 0)
        for (auto &p : nets[o.owner - 1].pads)
          if (hypot(p.x - o.x, p.y - o.y) < .01)
            p.plated = true;
      for (int j = -r; j <= r; j++)
        for (int i = -r; i <= r; i++) {
          int c = pos + j * columns + i;
          if (c < 0 || c >= layerArea)
            continue;
          double x = gridX(c) - o.x, y = gridY(c) - o.y;
          if (o.rotation) {
            double a = o.rotation * M_PI / 180;
            double u = x * cos(a) + y * sin(a);
            y = -x * sin(a) + y * cos(a);
            x = u;
          }
          double rad = o.shape ? min(o.w, o.h) * .5 : 0;
          double d = hypot(max(0., abs(x) - o.w / 2 + rad),
                           max(0., abs(y) - o.h / 2 + rad)) -
                     rad;
          // A pour keepout permits traces and through drills, but a
          // ground via inside it cannot terminate on the plane.
          if (!o.mask) {
            if (d < via / 2 + gap)
              noPlaneContact[c] = true;
            continue;
          }
          double g = o.hole ? holeGap : gap;
          if (d < via / 2 + g - 1e-7)
            noDrill[c] = 1;
          if (d > width.back() / 2 + g)
            continue;
          for (int z = 0; z < layerCount; z++) {
            if (o.mask != 3 && z != (o.mask < 0    ? -o.mask - 1
                                     : o.mask == 1 ? 0
                                                   : layerCount - 1))
              continue;
            for (int k = 0; k < profileCount; k++) {
              double limit = g + width[k] / 2;
              if (d >= limit - 1e-7)
                continue;
              auto &a = padOwner[(c + layerArea * z) * profileCount + k];
              a = (a && a != o.owner) ? -1 : o.owner;
            }
          }
        }
    }
    for (int k = 0; k <= profileCount; k++)
      for (int h = 0; h <= profileCount; h++) {
        double r = ((k == profileCount ? via : width[k]) +
                    (h == profileCount ? via : width[h])) /
                       2 +
                   gap;
        int lim = ceil(r / step);
        for (int j = -lim; j <= lim; j++)
          for (int i = -lim; i <= lim; i++) {
            double u = step * step * (i * i + j * j);
            if (u < r * r - 1e-8 ||
                (k < profileCount && h < profileCount && abs(i) != abs(j) &&
                 abs(abs(i) - abs(j)) == 1 &&
                 step * (abs(i) + abs(j)) / sqrt(2) < r - 1e-8))
              stencils[k][h].push_back(j * columns + i);
          }
      }
  }
  // Wire occupancy lives on one layer. A drill reserves all layers.
  vector<int> occupiedCells(const Route &r) {
    vector<int> ret;
    int prev = -1;
    for (int q : r.path) {
      ret.push_back(q);
      if (prev != -1 && prev / layerArea != q / layerArea)
        ret.push_back(drillBase + q % layerArea);
      prev = q;
    }
    if (r.planeDrop)
      ret.push_back(drillBase + r.path.back() % layerArea);
    return ret;
  }
  // Remove an entire net before pricing it. A branch can join its own
  // wire or through barrel, but never earns a connection to foreign copper.
  void stamp(const Net &net, int sign) {
    for (const auto &r : net.routes)
      for (int q : occupiedCells(r)) {
        int k = q >= wireCells ? profileCount : net.k;
        int u = q % layerArea;
        for (int h = 0; h < profileCount; h++)
          for (int off : stencils[k][h]) {
            if (k == profileCount) {
              for (int z = 0; z < layerCount; z++) {
                int c = u + z * layerArea + off;
                if (c >= 0 && c < wireCells)
                  occupancy[(c)*profileCount + h] += sign;
              }
            } else if (q + off >= 0 && q + off < wireCells)
              occupancy[(q + off) * profileCount + h] += sign;
          }
        for (int off : stencils[k][profileCount])
          if (u + off >= 0 && u + off < layerArea)
            drillOccupancy[u + off] += sign;
      }
  }
  float octile(int a, int b) {
    int x = abs(a % columns - b % columns),
        y = abs((a % layerArea) / columns - (b % layerArea) / columns);
    return max(x, y) + .414214f * min(x, y);
  }
  struct Node {
    int q;
    float score, cost;
    int drills;
    float travel;
    int previousDrill;
    bool operator<(const Node &b) const { return score > b.score; }
  };
  bool strict = false;
  float price = 2, scale = 1.7;
  int visited = 0;
  bool admissible(int q, int k, int id) {
    int a = padOwner[(q)*profileCount + k];
    return !a || a == id;
  }
  bool drillsClear(int a, int b) const {
    return hypot(a % columns - b % columns, a / columns - b / columns) * step >=
           via + gap - 1e-8;
  }

  // As in negotiated congestion routing, constrain only a realized conflict.
  // Rejecting close returns on every expansion can discard an alternate
  // launch for the same cell, even when the chosen path never uses it.
  bool findPath(Net &n, Route &r, int target, bool plane) {
    if (!search(n, r, target, plane, false))
      return false;
    if (!n.timed)
      return true;
    int previous = -1;
    for (size_t i = 1; i < r.path.size(); ++i) {
      if (abs(r.path[i] - r.path[i - 1]) < layerArea)
        continue;
      const int drill = r.path[i] % layerArea;
      if (previous >= 0 && !drillsClear(drill, previous)) {
        r.path.clear();
        return search(n, r, target, plane, true);
      }
      previous = drill;
    }
    return true;
  }

  // Grow from a new contact to any accepted part of this net. For plane
  // networks the alternative goal is a legal through drill into the pour.
  bool search(Net &n, Route &r, int target, bool plane, bool spaceDrills) {
    auto &p = n.pads[r.pin];
    int start = p.cell;
    int k = n.k;
    int id = n.id;
    ++epoch;
    priority_queue<Node> heap;
    auto add = [&](int x, float cost, int from, int drills = 0,
                   float travel = 0, int previousDrill = -1) {
      if (n.timed && (travel + octile(x, target)) * step > n.limit)
        return;
      if (n.timed && drills == 2) {
        if (returning[x % layerArea] == epoch &&
            returnBest[x % layerArea] <= cost)
          return;
        returning[x % layerArea] = epoch;
        returnBest[x % layerArea] = cost;
        prior[x % layerArea] = from;
      } else {
        if (seen[x] == epoch && best[x] <= cost)
          return;
        seen[x] = epoch;
        best[x] = cost;
        parent[x] = from;
      }
      float f = cost + (plane ? 0 : scale * octile(x, target));
      heap.push({x, f, cost, drills, travel, previousDrill});
    };
    if (admissible(start, k, id))
      add(start, 0, -1);
    if (p.plated)
      for (int z = 0; z < layerCount; z++)
        if (admissible(start % layerArea + z * layerArea, k, id))
          add(start % layerArea + z * layerArea, 0, -1);
    float bestVia = 1e12;
    int end = -1;
    int expanded = 0;
    while (!heap.empty()) {
      auto [u, f, cost, drills, travel, previousDrill] = heap.top();
      heap.pop();
      const bool exited = n.timed && drills == 2;
      if ((exited ? returnBest[u % layerArea] : best[u]) != cost)
        continue;
      if (f >= bestVia)
        break;
      if (tree[u] == mark && (!n.timed || exited)) {
        end = u;
        r.planeDrop = false;
        break;
      }
      if (++expanded > 240000)
        break;
      int from = exited ? prior[u % layerArea] : parent[u];
      int h = from >= 0 ? u - from : 0;
      for (int d : dir) {
        int v = u + d;
        if (!canStep(u, d, n) || (strict && occupancy[v * profileCount + k]))
          continue;
        float g = cost + (abs(d) == 1 || abs(d) == columns ? 1 : 1.414214f) +
                  (h && h != d ? 1.25f : 0.f) + history[v] +
                  (occupancy[(v)*profileCount + k] ? price : 0.f);
        if (n.timed && drills != 1)
          g += 0.25f;
        add(v, g, u, drills, travel + octile(u, v), previousDrill);
      }
      int q = u % layerArea;
      if ((n.timed && drills >= 2) || noDrill[q] ||
          (strict && drillOccupancy[q]))
        continue;
      // The current branch has not been stamped yet. Its launch barrel
      // still needs the same spacing as a drill from another branch.
      if (spaceDrills && previousDrill >= 0 && !drillsClear(q, previousDrill))
        continue;
      float vg =
          cost + history[drillBase + q] + (drillOccupancy[q] ? price * 6 : 0);
      if (plane) {
        if ((!strict || !noPlaneContact[q]) && vg + 5 < bestVia) {
          bestVia = vg + 5;
          end = u;
          r.planeDrop = true;
        }
      } else if (h && abs(h) <= columns + 1) {
        for (int z = 0; z < layerCount; z++)
          if (z != u / layerArea &&
              (drills || !n.carrierLayer || z == *n.carrierLayer) &&
              (!n.timed || drills != 1 || z == target / layerArea)) {
            int v = q + z * layerArea;
            if (admissible(v, k, id))
              add(v,
                  vg + (strict ? 2.5 / step : 32) + history[v] +
                      (occupancy[(v)*profileCount + k] ? price : 0.f),
                  u, drills + 1, travel, q);
          }
      }
    }
    visited += expanded;
    if (end < 0)
      return false;
    if (n.timed)
      while (end >= 0 && end / layerArea == p.l) {
        r.path.push_back(end);
        end = prior[end % layerArea];
      }
    for (int x = end; x >= 0; x = parent[x])
      r.path.push_back(x);
    reverse(r.path.begin(), r.path.end());
    return true;
  }
  void markTerminal(Pin p) {
    tree[p.cell] = mark;
    if (p.plated)
      for (int z = 0; z < layerCount; z++)
        tree[p.cell % layerArea + z * layerArea] = mark;
  }
  // Prim order keeps nearby branches together. The search may reach an
  // existing branch before reaching the particular heuristic target.
  void route(Net &n) {
    ++mark;
    vector<int> todo, connected, barrels;
    for (int j = 0; j < int(n.pads.size()); j++) {
      if (n.pads[j].joined) {
        connected.push_back(j);
        markTerminal(n.pads[j]);
        continue;
      }
      if (n.toPlane && n.pads[j].plated) {
        markTerminal(n.pads[j]);
        continue;
      }
      todo.push_back(j);
    }
    if (n.misses && todo.size() == 2)
      reverse(todo.begin(), todo.end());
    n.routes.clear();
    n.misses = 0;
    if (!n.toPlane && connected.empty()) {
      int j = todo[0];
      todo.erase(todo.begin());
      connected.push_back(j);
      markTerminal(n.pads[j]);
    }
    while (!todo.empty()) {
      int pos = 0, target = -1;
      float shortest = 1.e10;
      for (int i = 0; i < int(todo.size()); i++)
        for (int t : connected) {
          float d = octile(n.pads[todo[i]].cell, n.pads[t].cell);
          if (d < shortest) {
            pos = i;
            target = n.pads[t].cell;
            shortest = d;
          }
        }
      int pin = todo[pos];
      todo.erase(todo.begin() + pos);
      Route r{pin, {}};
      if (!findPath(n, r, target, n.toPlane)) {
        if (!n.toPlane && n.pads.size() == 2) {
          int t = connected[0];
          ++mark;
          markTerminal(n.pads[pin]);
          r.pin = t;
          if (findPath(n, r, n.pads[pin].cell, false)) {
            n.routes.push_back(move(r));
            break;
          }
        }
        n.misses++;
        if (!strict && n.misses <= 2)
          cerr << " missing " << n.name << "/" << n.pads[pin].id;
        continue;
      }
      connected.push_back(pin);
      markTerminal(n.pads[pin]);
      for (int q : occupiedCells(r)) {
        if (q < wireCells) {
          tree[q] = mark;
          continue;
        }
        int u = q % layerArea;
        barrels.push_back(u);
        for (int z = 0; z < layerCount; z++)
          tree[u + z * layerArea] = mark;
        for (int off : stencils[profileCount][profileCount])
          if (u + off >= 0 && u + off < layerArea)
            noDrill[u + off]++;
      }
      n.routes.push_back(move(r));
    }
    for (int u : barrels)
      for (int off : stencils[profileCount][profileCount])
        if (u + off >= 0 && u + off < layerArea)
          noDrill[u + off]--;
  }
  // Probe the same pad clearances and corner rule as routing. We only
  // need the scarce exits from enclosed pads, not the entire empty board.
  optional<vector<int>> nearbyExits(const Net &net, const Pin &start) {
    constexpr size_t maxCandidates = 16;
    ++epoch;
    queue<int> pending;
    pending.push(start.cell);
    seen[start.cell] = epoch;
    vector<int> sites;
    while (!pending.empty() && sites.size() < maxCandidates) {
      int u = pending.front();
      pending.pop();
      if (!noDrill[u % layerArea])
        sites.push_back(u % layerArea);
      for (const auto &pin : net.pads)
        if (pin.cell == u && pin.cell != start.cell)
          return nullopt;
      for (int d : dir) {
        int v = u + d;
        if (!canStep(u, d, net) || seen[v] == epoch)
          continue;
        seen[v] = epoch;
        pending.push(v);
      }
    }
    return sites;
  }
  bool canStep(int u, int d, const Net &net) {
    int v = u + d;
    if (v < 0 || v >= wireCells || u / layerArea != v / layerArea ||
        abs(u % columns - v % columns) > 1 || !admissible(v, net.k, net.id))
      return false;
    if (abs(d) == 1 || abs(d) == columns)
      return true;
    // Do not let a diagonal clip the expanded corner of a pad.
    int hor = (d == 1 + columns || d == 1 - columns) ? 1 : -1;
    return admissible(u + hor, net.k, net.id) &&
           admissible(v - hor, net.k, net.id);
  }
  void reportExits(const string &dest) {
    ofstream out(dest);
    out.exceptions(ios::badbit | ios::failbit);
    out << setprecision(12);
    for (const auto &net : nets)
      for (const auto &p : net.pads) {
        if (p.joined || p.plated)
          continue;
        auto sites = nearbyExits(net, p);
        if (!sites)
          continue;
        out << net.id << " " << p.id;
        for (int cell : *sites)
          out << " " << gridX(cell) << "," << gridY(cell);
        out << "\n";
      }
  }
  struct RouteCost {
    int vias = 0;
    int bends = 0;
    double length = 0;
  };
  RouteCost measure(const vector<Route> &routes) {
    RouteCost cost;
    for (const auto &r : routes) {
      int previous = 0;
      if (r.planeDrop)
        cost.vias++;
      for (size_t i = 1; i < r.path.size(); i++) {
        int d = r.path[i] - r.path[i - 1];
        if (abs(d) >= layerArea) {
          cost.vias++;
          previous = 0;
          continue;
        }
        if (previous && previous != d)
          cost.bends++;
        previous = d;
        cost.length += step * octile(r.path[i], r.path[i - 1]);
      }
    }
    return cost;
  }
  // Keep every terminal, tree junction and drill intact. Bevel one cell at
  // a time, checking both sides of a diagonal against the actual pad mask.
  void bevelCorners(Net &net) {
    ++mark;
    for (const auto &pin : net.pads)
      markTerminal(pin);
    for (const auto &route : net.routes) {
      tree[route.path.front()] = mark;
      tree[route.path.back()] = mark;
      for (size_t j = 1; j < route.path.size(); ++j) {
        const int cell = route.path[j];
        if (abs(cell - route.path[j - 1]) < layerArea)
          continue;
        for (int z = 0; z < layerCount; ++z)
          tree[cell % layerArea + z * layerArea] = mark;
      }
    }
    for (auto &route : net.routes) {
      auto &path = route.path;
      size_t written = 1;
      for (size_t j = 1; j + 1 < path.size(); ++j) {
        const int a = path[written - 1], b = path[j], c = path[j + 1];
        const int next = bevelCell(net, a, b, c);
        if (next != c)
          path[written++] = next;
      }
      if (path.size() > 1)
        path[written++] = path.back();
      path.resize(written);
    }
  }

  int bevelCell(const Net &net, int a, int b, int c) {
    if (tree[b] == mark || a / layerArea != b / layerArea ||
        b / layerArea != c / layerArea)
      return b;
    const int dx = b % columns - a % columns, dy = b / columns - a / columns;
    const int ex = c % columns - b % columns, ey = c / columns - b / columns;
    if (dx * ex + dy * ey != 0)
      return b;
    // Two axial steps become a diagonal. Two diagonal steps instead need
    // a clear midpoint on the line connecting their endpoints.
    int move = (dx + ex) + (dy + ey) * columns;
    if (dx && dy)
      move /= 2;
    if (!canStep(a, move, net) || occupancy[(a + move) * profileCount + net.k])
      return b;
    return a + move;
  }

  // Negotiation can leave detours around routes that have since moved.
  // Revisit one net at a time, with all the rest treated as fixed copper.
  bool missesPlane(const Net &net) const {
    if (!net.toPlane)
      return false;
    for (const auto &r : net.routes)
      if (r.planeDrop && noPlaneContact[r.path.back() % layerArea])
        return true;
    return false;
  }

  void shorten() {
    fill(history.begin(), history.end(), 0.f);
    strict = true;
    scale = 1.08;
    // Do not widen the planar skew by shortening a member below the
    // current minimum. Externally planned paths stay out of this pass.
    vector<double> minimum(nets.size());
    for (const auto &bus : timingGroups) {
      double shortest = INFINITY;
      for (int member : bus.members) {
        auto &n = nets.at(member);
        if (n.routes.size() == 1 && n.pads.size() == 2)
          shortest = min(shortest, measure(n.routes).length);
      }
      for (int member : bus.members)
        minimum.at(member) = max(minimum.at(member), shortest);
    }
    int removed = 0;
    for (auto &net : nets) {
      if (net.routes.empty() || any_of(net.pads.begin(), net.pads.end(),
                                       [](const Pin &p) { return p.joined; }))
        continue;
      stamp(net, -1);
      // During negotiation a drill can occupy an area where the pour
      // will be removed. Require physical plane contact when committing
      // the branch, even if it needs extra length or another drill.
      const bool needsContact = missesPlane(net);
      auto old = move(net.routes);
      auto original = measure(old);
      route(net);
      auto next = measure(net.routes);
      if (needsContact && net.misses)
        throw runtime_error("Plane terminal has no reachable copper");
      if (!needsContact &&
          (next.length + 1e-6 < minimum[net.id - 1] || net.misses ||
           next.vias > original.vias || next.bends > original.bends ||
           next.length > original.length + 1e-6)) {
        net.routes = move(old);
        net.misses = 0;
      } else
        removed += original.vias - next.vias;
      stamp(net, 1);
    }
    cerr << "Removed " << removed << " drill transitions" << endl;
  }
  // The existing footprint remains occupied by other nets. Mark remote parts
  // of this path as well, so the new bank cannot cross its own conductor.
  void keepOtherSections(const Net &net, int first, int last) {
    const auto &path = net.routes.front().path;
    ++epoch;
    for (int i = 0; i < int(path.size()); i++) {
      if (i >= first && i <= last)
        continue;
      for (int off : stencils[net.k][net.k]) {
        int cell = path[i] + off;
        if (cell >= 0 && cell < wireCells)
          seen[cell] = epoch;
      }
    }
  }
  bool extend(Net &net, double deficit, double room) {
    auto &path = net.routes.front().path;
    const int size = path.size();
    const int clearance = ceil((net.w + gap) / step);
    tuning::Change bestChange;
    auto clear = [&](int cell) {
      return cell >= 0 && cell < wireCells && seen[cell] != epoch &&
             admissible(cell, net.k, net.id) &&
             !occupancy[cell * profileCount + net.k];
    };
    for (int first = 0, last; first < size - 1; first = last) {
      const int d = path[first + 1] - path[first];
      last = first + 1;
      while (last + 1 < size && path[last + 1] - path[last] == d)
        ++last;
      if (last - first < clearance * 2)
        continue;
      const int h = find(begin(dir), end(dir), d) - begin(dir);
      if (h == 8)
        continue;
      const double unit = step * (h % 2 ? sqrt(2.) : 1.);
      const tuning::Budget budget{deficit, room, ceil((gap + net.w) / unit)};
      keepOtherSections(net, first - clearance, last + clearance);
      for (int side : {1, -1}) {
        const tuning::Section axis{first,
                                   last,
                                   d,
                                   dir[(h + 2 * side + 8) % 8],
                                   dir[(h + side + 8) % 8],
                                   dir[(h - side + 8) % 8],
                                   unit,
                                   h % 2 ? 2 : 1};
        tuning::search(path, axis, budget, clear, bestChange);
      }
    }
    if (bestChange.path.empty())
      return false;
    path = move(bestChange.path);
    return true;
  }

  struct Window {
    int index;
    double lower = 0, upper = INFINITY;
    double length = 0;
    double deficit() const { return lower - length; }
  };
  RouteCost tune(Net &net, const Window &goal) {
    auto cost = measure(net.routes);
    for (int pass = 0; cost.length < goal.lower && pass < 5; ++pass) {
      if (!extend(net, goal.lower - cost.length, goal.upper - cost.length))
        break;
      cost = measure(net.routes);
    }
    return cost;
  }

  // A short path can be trapped in a narrow channel. Only retry when
  // it still needs more than one out-and-back step. All other conductors
  // stay fixed and the same two-drill and clearance checks apply.
  void tuneCarrier(Net &net, const Window &goal) {
    auto bestCost = tune(net, goal);
    const double target = min(goal.lower, goal.upper) - 2 * step;
    if (bestCost.length >= target)
      return;
    for (int layer = 0; layer < layerCount; ++layer) {
      if (layer == net.pads.front().l)
        continue;
      Net trial = net;
      trial.carrierLayer = layer;
      route(trial);
      if (trial.misses)
        continue;
      bevelCorners(trial);
      if (measure(trial.routes).length > goal.upper)
        continue;
      const auto next = tune(trial, goal);
      if (next.length <= bestCost.length)
        continue;
      net.routes = move(trial.routes);
      bestCost = next;
      if (bestCost.length >= target)
        return;
    }
  }

  pair<double, double> range(const TimingGroup &group) {
    double shortest = group.shortest, longest = group.longest;
    for (int member : group.members) {
      auto cost = measure(nets.at(member).routes);
      if (cost.vias != 2)
        throw runtime_error("Unbalanced via transitions in timing group");
      longest = max(longest, cost.length);
      shortest = min(shortest, cost.length);
    }
    return {shortest, longest};
  }
  // Overlapping buses constrain the same conductor. Compute its length
  // interval once, before letting any group take the available free space.
  void matchLengths() {
    vector<Window> windows;
    for (const auto &net : nets)
      windows.push_back({net.id - 1, 0, INFINITY, measure(net.routes).length});
    for (const auto &group : timingGroups) {
      const double longest = range(group).second;
      for (int member : group.members) {
        auto &goal = windows.at(member);
        // Aim inside the skew limit. Failure to reach the preferred target
        // is allowed only when the actual range below is still in spec.
        goal.lower = max(goal.lower, longest - group.skew / 5);
        goal.upper = min({goal.upper, longest, group.shortest + group.skew});
      }
    }
    sort(windows.begin(), windows.end(), [](const auto &a, const auto &b) {
      return a.deficit() > b.deficit();
    });
    for (auto &goal : windows) {
      if (goal.deficit() <= 0)
        continue;
      auto &net = nets.at(goal.index);
      stamp(net, -1);
      tuneCarrier(net, goal);
      stamp(net, 1);
    }
    for (const auto &group : timingGroups) {
      auto [low, high] = range(group);
      cerr << "Matched range " << low << ".." << high << " mm, budget "
           << group.skew << " mm\n";
      if (high - low > group.skew + 1e-6)
        throw runtime_error("Could not meet length constraints");
    }
  }
  void writeRoutes(string dest) {
    ofstream o(dest);
    o.exceptions(ios::badbit | ios::failbit);
    o << setprecision(12) << ox << " " << oy << " " << step << " " << columns
      << " " << rows << " " << layerCount << "\n";
    for (auto &n : nets)
      for (auto &r : n.routes) {
        o << n.id << " " << r.pin << " " << r.planeDrop;
        for (int v : r.path)
          o << " " << v;
        o << "\n";
      }
  }

public:
  bool solve(int layers, double pitch, int rounds, const string &dest) {
    layerCount = layers;
    step = pitch;
    cin.exceptions(ios::failbit | ios::badbit);
    readBoard();
    setup();
    if (!rounds) {
      reportExits(dest);
      return true;
    }
    for (const auto &net : nets) {
      if (!net.timed)
        continue;
      if (net.pads.size() != 2 || net.pads[0].l != net.pads[1].l ||
          net.toPlane ||
          any_of(net.pads.begin(), net.pads.end(),
                 [](const Pin &p) { return p.joined || p.plated; }))
        throw runtime_error(
            "Timed signals require two surface terminals on the same layer");
    }
    vector<int> order(nets.size());
    iota(order.begin(), order.end(), 0);
    // The input orders two-pin connections by increasing span. Route
    // longest timed paths first while they can still take direct lines.
    auto ordinary = stable_partition(order.begin(), order.end(),
                                     [&](int i) { return nets[i].timed; });
    reverse(order.begin(), ordinary);
    // Keep conflict-free nets stable. Charges on contested cells accumulate
    // across passes, even when the current occupant later finds another path.
    int stalls = 0;
    int fewest = INT_MAX;
    for (int round = 0; round < rounds; round++) {
      visited = 0;
      int misses = 0, conflicts = 0, routed = 0, collision = 0, viaCount = 0;
      // When the same nets keep exchanging a violation, let them challenge
      // nearby occupied tracks for one round. History still discourages the
      // old conflict, and all displaced nets have to pass the next audit.
      price = min(64.f, 2.5f + round * .85f);
      if (stalls >= 6) {
        price = 1.5f;
        stalls = 0;
      }
      for (int i : order) {
        auto &n = nets[i];
        if (round && !n.conflicts && !n.misses)
          continue;
        stamp(n, -1);
        auto old = move(n.routes);
        auto missing = n.misses;
        route(n);
        if (n.misses > missing && !old.empty()) {
          n.routes = move(old);
          n.misses = missing;
        }
        stamp(n, 1);
        routed++;
      }
      for (auto &n : nets) {
        n.conflicts = 0;
        misses += n.misses;
        stamp(n, -1);
        for (auto &r : n.routes) {
          bool dirty = false;
          for (int q : occupiedCells(r)) {
            if (q >= wireCells)
              viaCount++;
            if (q >= wireCells ? drillOccupancy[q - drillBase] != 0
                               : occupancy[(q)*profileCount + n.k] != 0) {
              dirty = true;
              history[q] += (q >= wireCells ? 12 : 1.9);
              for (int d : dir)
                if (q + d >= 0 && q + d < wireCells + layerArea)
                  history[q + d] += (q >= wireCells ? 2.5 : 0.48);
              collision++;
            }
          }
          if (dirty) {
            n.conflicts++;
          }
        }
        conflicts += n.conflicts;
        stamp(n, 1);
      }
      cerr << "\n"
           << round << " time " << double(clock()) / CLOCKS_PER_SEC
           << " reroute " << routed << " expanded " << visited << " missing "
           << misses << " conflicting " << conflicts << " cells " << collision
           << " vias " << viaCount << "\n";
      const int score = misses * 1000 + conflicts * 10 + collision;
      if (score < fewest) {
        fewest = score;
        stalls = 0;
      } else {
        stalls++;
      }
      if (!score) {
        shorten();
        for (auto &net : nets) {
          stamp(net, -1);
          bevelCorners(net);
          stamp(net, 1);
        }
        for (const auto &net : nets)
          if (missesPlane(net))
            throw runtime_error("Plane drop terminates within a pour keepout");
        matchLengths();
        writeRoutes(dest);
        return true;
      }
      reverse(order.begin(), order.end());
    }

    return false;
  }
};
int main(int argc, char **argv) {
  if (argc != 5)
    return 2;
  try {
    NegotiatedGrid grid;
    if (!grid.solve(stoi(argv[1]), stod(argv[2]), stoi(argv[3]), argv[4]))
      return 1;
  } catch (const exception &ex) {
    cerr << ex.what() << "\n";
    return 2;
  }
}
