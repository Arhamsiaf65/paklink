"""Unit tests for plate candidate selection. Run: python -m unittest test_plates.py"""
import unittest

from plates import Token, find_plates


def token(text, x1, y1, x2, y2, confidence=0.95):
    return Token(text, confidence, x1, y1, x2, y2)


class FindPlatesTest(unittest.TestCase):
    def test_letters_and_number_split_into_two_regions_form_one_plate(self):
        plates = find_plates([token("LEA", 100, 50, 220, 110), token("4729", 250, 52, 420, 112)])
        self.assertEqual([(p.letters, p.digits, p.text) for p in plates], [("LEA", "4729", "LEA 4729")])

    def test_province_band_above_the_plate_is_ignored(self):
        plates = find_plates([token("PUNJAB", 180, 10, 340, 35), token("LEA4729", 100, 50, 420, 112)])
        self.assertEqual([p.digits for p in plates], ["4729"])

    def test_registration_year_is_kept_apart_from_the_number(self):
        (plate,) = find_plates([token("LEB-17-1234", 0, 0, 300, 60)])
        self.assertEqual((plate.letters, plate.digits, plate.text), ("LEB", "1234", "LEB 17-1234"))

    def test_shop_signs_and_phone_numbers_are_not_plates(self):
        plates = find_plates([token("Rehman Motors", 0, 0, 400, 50), token("0300-1234567", 0, 80, 400, 130)])
        self.assertEqual(plates, [])

    def test_each_car_in_a_frame_becomes_its_own_candidate(self):
        plates = find_plates([
            token("ICT", 50, 300, 110, 330), token("4417", 120, 300, 200, 330, 0.9),
            token("LED", 700, 500, 780, 540), token("9081", 790, 500, 900, 540, 0.97),
        ])
        self.assertEqual({p.letters + p.digits for p in plates}, {"ICT4417", "LED9081"})
        self.assertEqual(plates[0].digits, "9081")  # most confident first

    def test_number_without_readable_letters_is_a_weaker_candidate(self):
        (plate,) = find_plates([token("4729", 0, 0, 200, 60, 0.9)])
        self.assertEqual((plate.letters, plate.digits), ("", "4729"))
        self.assertLess(plate.confidence, 0.9)

    def test_low_confidence_readings_are_dropped(self):
        self.assertEqual(find_plates([token("LEA4729", 0, 0, 300, 60, 0.3)]), [])


if __name__ == "__main__":
    unittest.main()
