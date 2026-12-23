from unittest import TestCase

from shapely import box

from return_paths import uncovered_runs


class ReturnPathTest(TestCase):
    def test_retains_barrel_gap_and_split_as_separate_findings(self):
        route = [
            {"route_type": "wire", "x": 0, "y": 0, "layer": "top"},
            {"route_type": "wire", "x": 5, "y": 0, "layer": "top"},
            {"route_type": "via", "x": 5, "y": 0},
            {"route_type": "wire", "x": 5, "y": 0, "layer": "bottom"},
            {"route_type": "wire", "x": 7, "y": 0, "layer": "bottom"},
        ]
        ground = box(-1, -1, 2, 1).union(box(3, -1, 4.75, 1))
        self.assertCountEqual(
            uncovered_runs(route, {"top": ground}),
            [
                ("top", "otherVoid", 1),
                ("top", "viaAdjacent", 0.25),
                ("bottom", "noAdjacentGround", 2),
            ],
        )
