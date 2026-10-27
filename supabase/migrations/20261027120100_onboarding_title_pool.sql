-- =============================================================================
-- Onboarding puanlama havuzu (referans veri)
-- =============================================================================
-- Manuel puanlama ekranında gösterilen 48 başlık. Seçim ölçütleri:
--   * Çoğu kişinin izlemiş olması (soğuk başlangıçta ortak başlık sayısını artırır)
--   * Zevkleri ayrıştırması: gişe filmi / sanat sineması, komedi / dram, yerli / yabancı
--     gibi "kutuplaştıran" başlıklar korelasyon için en bilgilendirici olanlardır.
-- title: Türkiye'de bilinen ad; original_title + alt_titles: Letterboxd/Netflix CSV
-- eşleştirmesinde kullanılan adlar. Poster ve TMDB kimliği zenginleştirme görevinde eklenecek.
-- =============================================================================

insert into public.titles (kind, title, original_title, alt_titles, release_year, onboarding_rank) values
  ('movie', 'Esaretin Bedeli', 'The Shawshank Redemption', '{}', 1994, 1),
  ('movie', 'Babam ve Oğlum', 'Babam ve Oğlum', array['My Father and My Son'], 2005, 2),
  ('movie', 'Ucuz Roman', 'Pulp Fiction', '{}', 1994, 3),
  ('movie', 'Başlangıç', 'Inception', '{}', 2010, 4),
  ('movie', 'Recep İvedik', 'Recep İvedik', '{}', 2008, 5),
  ('movie', 'Parazit', '기생충', array['Parasite'], 2019, 6),
  ('movie', 'Aşıklar Şehri', 'La La Land', '{}', 2016, 7),
  ('movie', 'Kış Uykusu', 'Kış Uykusu', array['Winter Sleep'], 2014, 8),
  ('movie', 'Kara Şövalye', 'The Dark Knight', '{}', 2008, 9),
  ('movie', 'Ruhların Kaçışı', '千と千尋の神隠し', array['Spirited Away'], 2001, 10),
  ('movie', 'G.O.R.A.', 'G.O.R.A.', '{}', 2004, 11),
  ('movie', 'Dövüş Kulübü', 'Fight Club', '{}', 1999, 12),
  ('movie', 'Alacakaranlık', 'Twilight', '{}', 2008, 13),
  ('movie', 'Yıldızlararası', 'Interstellar', '{}', 2014, 14),
  ('movie', 'Eşkıya', 'Eşkıya', array['The Bandit'], 1996, 15),
  ('movie', 'Sil Baştan', 'Eternal Sunshine of the Spotless Mind', '{}', 2004, 16),
  ('movie', 'Baba', 'The Godfather', '{}', 1972, 17),
  ('movie', '7. Koğuştaki Mucize', '7. Koğuştaki Mucize', array['Miracle in Cell No. 7'], 2019, 18),
  ('movie', 'Midsommar', 'Midsommar', '{}', 2019, 19),
  ('movie', 'Amelie', 'Le Fabuleux Destin d''Amélie Poulain', array['Amélie'], 2001, 20),
  ('movie', 'Avengers: Endgame', 'Avengers: Endgame', '{}', 2019, 21),
  ('movie', 'Bir Zamanlar Anadolu''da', 'Bir Zamanlar Anadolu''da', array['Once Upon a Time in Anatolia'], 2011, 22),
  ('movie', 'Titanik', 'Titanic', '{}', 1997, 23),
  ('movie', 'Kapan', 'Get Out', '{}', 2017, 24),
  ('movie', 'Hababam Sınıfı', 'Hababam Sınıfı', array['The Chaos Class'], 1975, 25),
  ('movie', 'Büyük Budapeşte Oteli', 'The Grand Budapest Hotel', '{}', 2014, 26),
  ('movie', 'Matrix', 'The Matrix', '{}', 1999, 27),
  ('movie', 'Beni Adınla Çağır', 'Call Me by Your Name', '{}', 2017, 28),
  ('movie', 'Vizontele', 'Vizontele', '{}', 2001, 29),
  ('movie', 'Her Şey Her Yerde Aynı Anda', 'Everything Everywhere All at Once', '{}', 2022, 30),
  ('movie', 'Joker', 'Joker', '{}', 2019, 31),
  ('movie', 'Hayat Ağacı', 'The Tree of Life', '{}', 2011, 32),
  ('movie', 'Mustang', 'Mustang', '{}', 2015, 33),
  ('movie', 'Felekten Bir Gece', 'The Hangover', '{}', 2009, 34),
  ('movie', 'Yüzüklerin Efendisi: Yüzük Kardeşliği', 'The Lord of the Rings: The Fellowship of the Ring', '{}', 2001, 35),
  ('movie', 'Aile Arasında', 'Aile Arasında', '{}', 2017, 36),
  ('movie', 'Bir Rüya İçin Ağıt', 'Requiem for a Dream', '{}', 2000, 37),
  ('movie', 'Barbie', 'Barbie', '{}', 2023, 38),
  ('movie', 'Ahlat Ağacı', 'Ahlat Ağacı', array['The Wild Pear Tree'], 2018, 39),
  ('movie', 'İhtiyar Delikanlı', '올드보이', array['Oldboy'], 2003, 40),
  ('movie', 'Aşk ve Gurur', 'Pride & Prejudice', '{}', 2005, 41),
  ('movie', 'Organize İşler', 'Organize İşler', array['Magic Carpet Ride'], 2005, 42),
  ('movie', 'Oppenheimer', 'Oppenheimer', '{}', 2023, 43),
  ('movie', 'Taksi Şoförü', 'Taxi Driver', '{}', 1976, 44),
  ('movie', 'Kuru Otlar Üstüne', 'Kuru Otlar Üstüne', array['About Dry Grasses'], 2023, 45),
  ('movie', 'Aslan Kral', 'The Lion King', '{}', 1994, 46),
  ('movie', 'Selvi Boylum Al Yazmalım', 'Selvi Boylum Al Yazmalım', array['The Girl with the Red Scarf'], 1977, 47),
  ('movie', 'Gün Doğmadan', 'Before Sunrise', '{}', 1995, 48)
on conflict on constraint titles_dedupe_unique do update
  set original_title = excluded.original_title,
      alt_titles = excluded.alt_titles,
      onboarding_rank = excluded.onboarding_rank;
