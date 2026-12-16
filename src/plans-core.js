/* مُعين المعلّم — محرّك الخطط: المواضع والمقادير والمولّدات (لا يعتمد على الواجهة)
   ترقيم صفحات مصحف المدينة المعتاد (٦٠٤ صفحات) وبدايات أرباع الأحزاب من مكتبة quran-meta (رخصة MIT).
   كل عدد هو الفرق عن الذي قبله بالأساس ٣٦، والقيمة ترتيب الآية في المصحف كله بدءًا من الصفر.
   مواضع الآيات بالأسطر (LSTR) من تخطيط مصحف المدينة طبعة ١٤٠٥هـ (١٥ سطرًا في الصفحة) لمجمع الملك فهد،
   بعُشر السطر: الصحيح أن الآية تبدأ من أول سطر، والكسر أنها تبدأ داخله. يولّده tools/build-lines.py. */
'use strict';
const PlanCore = (() => {
  const PSTR =
      '0 7 5 b 8 5 8 b 9 4 8 7 7 5 5 8 4 7 7 7 8 7 4 8 a 6 7 5 5 4 6 6 8 5 4 5 6 3 4 8 3 4 4 3 5 5 5 7 1 4 9 6 7 7 8 8 7 9 9 7 6 8 9 8 7 6 b 8 8 5 4 8 8 7 6 8 6 6 5 3 5 4 3 7 4 7 7 8 6 9 5 7 5 3 7 4 8 8 6 7 6 7 7 8 8 5 3 3 4 4 4 6 8 5 5 4 5 7 7 6 6 6 7 6 8 5 5 7 8 a 9 8 9 8 7 9 5 8 9 4 7 9 8 6 7 6 5 4 5 6 8 b b 8 7 6 8 6 a 6 8 6 8 9 g a 7 6 6 6 4 4 7 8 9 8 b 8 8 9 8 7 5 7 9 8 6 6 7 7 6 5 5 4 7 7 7 7 4 7 7 7 6 7 5 6 5 7 6 8 6 5 8 9 b 8 9 8 a 9 9 8 7 7 9 9 8 8 9 9 a 7 9 b 9 a a 8 8 7 6 9 b 6 9 8 9 8 8 5 8 5 a 6 8 6 5 8 6 9 9 a f g k j k f 8 c 8 8 c a 8 7 8 6 9 8 8 a 7 a a b b 9 8 9 b a 8 b b 5 7 7 b 8 8 d 9 e d b e d d d c j f p e d c b b f c a a e b 9 d f 9 9 b b 5 a 8 7 8 8 9 9 8 6 h a f h f f f e a a 7 4 5 7 a 5 3 5 9 9 c b c c a j k l n s p n o n l d 9 d 9 b 8 d c a 8 8 7 7 8 7 9 b 7 7 a 8 9 7 8 7 7 b b a 9 8 9 9 a b 8 9 6 b 9 a 6 9 7 8 5 8 7 4 8 b 7 7 8 9 8 9 9 8 7 c 8 6 d f d e g d o r p q o r t g a g j m a 5 b a 9 7 9 b 7 8 9 9 8 7 9 9 8 b 8 b 9 9 9 8 8 a 5 7 9 d 7 c c b e d d g i l k d 9 a a 9 6 8 7 b 8 a 9 9 6 8 5 5 7 7 f k g o l n h i q i o l m m o r r y q n 8 7 6 5 6 5 a 4 6 7 8 5 6 7 9 8 7 7 9 9 5 7 7 5 c e j r i q s t f i d f j i u s q k p v u p v 16 t p s r m w u n r t q r c i l h e e',
    RSTR =
      '0 w i g f h e i i g j c e g e a a a 9 b i i j n i k k k i f f b c c m g e c e l d f e b f e a g f f c o n n f l g g e a f u g i n t p e f i i l j k f i f c e f i i b i f r i j p i h k n o m n n o o f e g i i p 1d 1e t l o f l i m r k t t f j o o x 11 14 1i s s p s m w u i j m j z 13 18 k e i c k w p 1f 1n 1y 1b q t q n h m p d p k o u n s n k h d k 9 n e m n q w w 19 1p 1q 1m v 18 o l n k k p s g m k e o q x 1d 1i q k o n n c d v 1d 1h 1f 19 1b 26 22 11 e d j k l e q c c u 1g 1y 1i 1b 1l 1m 1r 2e 1z 1j 1s 23 1v 1s';
  /* مواضع بدايات الآيات بعُشر السطر من أول المصحف (٦٢٣٧ موضعًا، آخرها ٩٠٤٦ سطرًا).
     وسور اسمها في آخر سطر من الصفحة السابقة (تُحسب الصفحة كما هي مطبوعة: ١٥ سطرًا). */
  const LSTR =
      '0 k a 5 5 8 7 p m a d f k d f c d e d 8 k h 9 g j 6 m p f p m g 14 1a o j l v i c o g j k a h d g j b a e b 9 d h n e e 9 a v g a n p l y 1y t i f e c l l k e p b f 10 m r a d s p h g 15 k 1u g 10 c u v w h 14 k b s m g d d r 2e f j u g i m z k m h z v e f d t d r h e g k s s g j m j 9 j w e g y l b h z g m 1f 14 11 i 8 k j 12 p 9 d d i a c p n e g a 9 1d v f p h d m j h p y i f 1t 15 c k c f j z 1m n 23 n y i s 6 e o e 1s z 13 g w i a t i g g f l g j i n 1g w p q 1w m y u 1c w l j f d 8 15 1a r 1e z 1t v 1h r 13 c j z b b w a k 1n 1f 14 1y n 17 e 1j l 1c q w 1a 20 14 q p d 1a 10 15 y j k i s z 18 p 1d b o d l g g 46 11 s x 1g l 6 c h b c 19 d d i h d z 10 v d g i t v r g k g h p m t l q f c c 8 g r y f o h m h a n m a k a 1e p a p d 9 10 g g 9 e 7 u d 7 x j k f g g b d k t a 12 9 v x v g 14 a k z f n d a c g q f q c c b p d k g k c 13 i g m b c b y e 12 g p c k r x u q e f c f j h b c g g 8 9 h k s l f 9 b t 9 g d u r m l c k 9 q 1k 13 24 n 10 f 7 u k j f 9 u k b z j e l c i k g e m e i z v p c x g t z p n b f q c o e 1e 8 9 m z q 10 h q e g 15 m j j h 21 2t t k v k o w 17 p h m 2e 1g 27 j g b s h i w s 1k p 18 p m f g d h 1f g a 16 v i d a q a 9 l b n p m t x j m l v o q 8 6 o 9 d g l r w m 19 y h e r e z o m e f n w 14 14 24 m 1g 11 8 t g a s m 28 s o i 8 f n m e d e 15 t n j e b y a a r m k k d 1c z t e w a e g 13 y j 7 i x 14 m e l d p f e d t b m 15 k p 8 u 8 f g h v z h j h d d b p 1m p y d k 1e 17 1l 1y v 1d 28 m x f c v 1u 15 10 10 t 1d 10 r o h k q i f i q g g b u 1d 16 e j q e h e l 2c z k 1g 17 s i 1o x b m s j y f a m c h r f f g 1c h q p x o p m 12 r d x h s m g o l 13 m g h b i d 1h i l g q n 1a n t a c k p b k o l 1h v l f 25 h n i n h 13 r b n a 12 e e b c x f d c i d s a o a b g 8 w g d d a a u b f d 9 j p f h n t c h l j g d d i l a n g h b q i t j v a k n h u q i d h 9 r 9 6 p f 1e 15 c w g e e i i h q r d h u a c e g j j 14 p 1f y h g i g 1b i i i c h d c e q m g o r h s d j c a u g o r k x x c b 12 a z b d p a n 19 y w v p 16 k u 1c 10 10 g 14 9 y 1f 14 m l c g 13 x i g g a 8 q n m e e b b b 7 d e d k d c 6 4 8 g d h o 7 u d d 8 m w l k l g r p c j e 11 14 h q c k z o b k d g h m r c 12 11 a j y k k 9 c c g i e h c 8 x k w i 13 x u b j 9 j f e g b d 1f 10 n m 10 d 9 e k f l m b b d n s d j a i b 6 8 9 8 9 5 d 6 b g c 7 6 5 6 3 k b 6 f q k s f o d k q c f 14 o a d q v 1a i q 14 i q m 17 d j g i 15 11 1q 15 a 1n v n 11 k l a m n 15 d k q h 8 h 11 d c u h 8 c 6 b n a x r x e 7 9 e j r a e d a c f 8 o c j d 16 k a e e d s 9 f i r s g 9 e n p 8 q d b b d p i q f d m j j l f q j r q i m c 13 18 q o h g m 14 m j b k i m a d d f 9 12 c f l a w s l b c o e 1f g m n k g z o z k v l g c i n t i d q n r p i d 9 r 19 w o c y z y z i i 16 o 1c 11 x m 1m k u g k j m n k l n h s e r k e d g o v w g k l j j x m 1c 11 z u h 1b g b h f r r s a s i i l d m e m t q o 12 p i i k v z r i i h l e v p s g 1e y o n h i y w b 1l m s k l h j o m r h q t y r h h 9 k i o s m c 12 k h x n j l 15 s 1d b j s l c h t d b g o e k g k d f c d b j g e 8 j c b e d m f 7 h b k l 11 b 6 i d s j s a h y g l m h a c i 7 a g a n b c 6 n w e v 8 h p n d a 9 m h g f i d o b e p o b u 8 n 7 m h 11 q d h d r k g f h 15 s d q c 7 k g 9 b u j n a u g 9 i e g e k b q c l n m f k i l j i e m i h 7 h k f c g r j n k f l c b h i d d f c 5 e d t a 8 v g a w m c o y m b k j q m 9 9 c c c a q d g 7 a a f j k l b d i i 8 t c b h i a 5 j q 8 j h h s 9 f f i a a g c j 5 m k k d 13 c q m o l a e e j w l i b a u s s d x o n t a c r f d 9 n u b e f a k 9 b h 9 8 i j i u n s w j h 8 c e 7 d z q i d 12 k d k g g e l o c q c f h f 8 j a a f 19 r f 9 a e 9 g h x m t z s p w u p g g 9 g u e o n e 16 15 u d 8 d n g 8 m g h e b t 1b f z d o q j l a e i i k 14 g m n t 11 g d 17 15 v k m e 8 9 l p f 6 10 1i m h g f m d 6 f k v c j f g u f f c a i c v l h c d 9 9 b f s 9 b 9 7 a 8 a 7 7 a 7 7 a a a 6 8 d 9 b f 8 a 6 9 7 d b 6 8 8 b 6 7 6 5 5 c 6 6 c 6 9 6 5 b 9 8 6 6 9 7 a 9 9 7 7 7 8 6 5 8 7 g b 6 7 5 6 6 6 5 b 6 4 5 7 7 6 8 7 5 7 i 5 9 g 6 6 6 6 4 7 6 9 8 7 7 v h b 9 d 9 h d c g m l h w e 7 8 b 7 b 9 e d b j q q k d m g g p c v z e k d a j 8 f g h 7 9 h f 8 d b b b 8 e 9 a g e o k i h e g g d n h o r f b t x l m j v y 9 b g b q c g u p o z k l g i l b c c k j m d g t j h b n h w d i o o 5 h k b a a d l p e h 9 18 g a f j g u c i a a t e 8 k g d i g d e 9 t d e c c c e c f 9 m i d f d 7 h d a b 6 l e j i b a 6 r c i f g d n k n r g i c q c g h f m m l b h b e i b h d g a e c b f d 9 k e b c e o e j d u h n g k i b f a a f 9 8 l h u i 4 8 h c c 7 c f 9 b d l l l 10 t 1b h 11 13 8 h a n g x w e u g c d c d g 7 h h 8 i 9 9 o g d f v u g g d f l n u l c g c c l 9 e a 6 7 a c g 7 a g 9 c p d j d a 11 c 8 3 l c c 3 e 6 3 c h c i 9 b c 7 c e 6 b f 9 c 5 f l m 8 5 h g a d h e f d a 7 7 9 c d 8 a c i 8 g a a k c a b 9 d 8 b a d 9 c c b 8 8 c c b d e b f f a a 8 6 c a 8 4 t e d b b 8 g e 8 b d a 8 9 9 h a o h b 8 a 6 9 8 b 7 7 6 a 6 5 c 5 7 a 5 7 d d e l 7 4 8 5 c 7 8 5 i 5 a 5 c b a 6 e 4 6 a b 5 5 5 3 5 2 5 2 4 3 4 3 4 5 6 5 m x 4 8 5 7 9 8 l a 4 8 6 a j a a 7 a f a 7 g 8 g c 9 c 6 5 f 9 s j d b b c h a 5 h h b 6 9 a u i d c g a 7 5 j 6 l u b c 9 7 a 7 b 9 5 6 f b a b b g i a d d 6 7 f i 7 k f 8 9 d g a l h f c m f u c k d g a f c c a c 8 c 6 a 8 b e e 8 8 c 6 l e a a h f l f b c c d n c 9 j e g g h o d e o c a 9 a c 6 9 7 f 9 b 9 7 a 9 b a c d a a 8 8 b b m k 9 f g i k e g i c k b a o d d t i c a g b d n f c 8 c c j k f 7 8 e f b 8 l m t c c 23 b b b g 9 q e c j l b q 12 k 7 5 e t b t m g q e w l a b n j u o c c 14 n a 5 g j p i d 8 b b s j o i h d n c i i j g e q e k 8 c h f 12 y a f b k 1o e 6 6 6 6 c 8 7 7 5 8 8 6 s 5 7 b d e b f 6 e p 9 6 11 e 8 6 6 d p 9 a 5 b c 5 6 d 7 6 k a 9 9 7 8 c c 9 a 5 7 7 7 6 6 a 8 c c 9 6 b 5 b 7 b m a 6 a c b b b 8 d 6 a d 9 7 a 7 f 7 6 n a 6 7 8 a 8 5 9 g c 9 d 8 9 a 8 6 f c 9 7 8 9 b b h i l o h k 9 j 9 c 9 a p e g f h e 9 8 l b z t g b b p n m i h 2l k 1f f 1d f k e q s k 8 y a p d h c 7 g j c j o 1a c e 1i n u 2p 19 x m v j o h e e j l d h b 9 b 9 f c k n l u l c a a 9 c c 7 e c d i a f c c j a 8 j d l b g f 6 d f b c 8 b g d e 6 d e j f c d h 8 e 5 e m a k a b d i e 8 o b 6 7 a a 9 9 7 5 8 5 6 a 6 9 7 6 9 a 6 b 8 6 a 5 6 8 9 a 6 7 6 7 7 a 9 6 7 6 7 c 5 7 b 9 4 5 4 n 6 a 9 6 5 4 4 5 4 6 4 9 6 f 4 6 4 8 6 5 6 7 6 4 7 6 5 7 4 6 5 6 9 9 6 6 6 4 4 5 5 5 5 7 5 4 5 6 5 5 4 3 6 7 6 5 6 4 4 a 4 8 6 6 5 4 8 5 a 7 5 7 6 4 6 3 5 a 6 7 5 5 6 4 3 8 9 5 4 a 6 4 7 4 4 a 6 4 6 6 5 5 7 6 a 9 8 6 c 6 4 7 4 4 b 6 a 8 6 5 5 4 4 7 7 6 6 5 3 5 a 7 6 a 7 6 a a 6 b 8 5 5 4 6 3 5 8 6 7 7 8 6 6 4 6 6 6 7 4 6 6 5 9 6 8 7 5 4 4 5 6 5 7 6 6 6 w i 4 c a c 7 g d 6 h 9 h 9 e g j b l t d d e d k g 9 8 c 8 8 6 c c g a g d b d x c d a t f h e c j a e e a c d i a 8 e u o n n k d d c c b 9 9 9 b 8 a d 6 9 8 b f h b e 8 g h i a f h g c m 5 c o h f p k j k c j k d 12 d 9 j s k a c v e u e w h v m k u a h k j j u f h d e n d o n n s d q 9 8 d g j d r m n g h a j g 8 9 e h 9 f k o h c k s t r m j i t g j i i h h l b e c b b h n b u a n h j b f w e e k 9 i h l z d m j v 9 k j q g a k d q l 10 r f c d q u o f g h k s g a f a 7 l 7 d g d m h g 9 j h c l 4 9 g a b a n 13 g 9 7 e 7 e f 8 c g c o i j q g 9 l y g r d e i 9 b f e k l p h f e b c k k t a j b b f n e l d l 9 c m 6 4 c 9 k h a 9 p g i f k v m h e d q m h g 9 g b l c o e j o v 12 b a i n h 9 b 7 h f c l j i i g c 9 e n e e h e c k j a b j p c 7 w z 13 k b n k 9 e p f d e j g 12 r g k j i i m g k h k h m y h 1o m 1d i e h 8 4 i 9 a 7 8 g q 22 12 n 26 b v g f i o o a c f 7 9 c b a g 9 f m o 10 h y f d i h f u d e s m s l k 9 k m d j q l i a c d g a b 13 i 12 e a c p c l c f i v d f q d 7 8 f a a c f 16 h l b e e f n h r t y z m b 8 5 z 6 5 4 e 4 c h 8 o l l e h r g c e l u d o v j k r t u l 4 4 4 4 8 8 c e 9 f h a d d 8 6 e b d 8 9 h 6 6 8 8 d 8 c c 6 d d a h a b a f 9 6 8 6 b b m 8 a 9 b e c d 8 8 6 5 7 d 7 b 6 7 e d g 9 b 9 c 8 8 9 9 a c c b c h a k d 4 3 3 9 7 5 9 5 8 c 4 4 5 4 8 4 4 6 6 7 9 7 4 4 4 5 7 5 9 6 5 6 5 9 8 6 6 6 5 4 4 3 4 5 5 6 6 4 6 7 4 8 4 6 5 7 4 7 5 6 6 6 7 6 7 7 5 5 5 6 6 8 5 8 7 5 4 5 5 5 5 5 5 6 6 4 5 3 4 6 4 5 4 5 4 8 7 6 5 4 p 5 4 9 5 4 5 4 5 5 6 e 6 9 6 5 7 6 6 7 6 6 5 8 7 5 5 5 4 5 5 5 5 5 4 5 5 5 6 5 5 6 6 6 6 8 6 8 8 7 5 5 4 3 4 5 b 5 4 4 4 4 5 4 4 3 5 5 5 7 3 5 4 4 4 8 4 4 8 5 f e 6 9 b 8 c 9 c 8 b 7 9 a 6 a 8 a 9 5 9 9 n e w a t f g b 9 7 c 8 a c 8 5 6 7 5 c 7 b d b 7 7 9 7 6 9 6 6 6 6 5 6 5 a a a 8 8 5 9 8 3 4 7 6 8 a 6 7 d 9 5 6 6 5 5 6 6 5 7 9 4 5 r c x i u 11 x w p n 7 6 8 5 j f d h a j v k 10 f b e c 7 l 5 9 j b a g i c 14 e a m w g e l l o c m b j g l e k f a d e i e 9 f 9 g 7 p l k 9 15 c r k k l 8 e e r c y n g l g i g a g e e i 8 h v g a b p k f 18 q c d 7 d w q b s d d r c h m f d h p d g l d d c 7 h u h k d j r c a w g l y d a e 9 7 7 g c c g y d h 9 s i d i l 7 8 9 j j a b g f f m b n p l j 7 8 e k l c e q c d d j p k 5 e i c e q g l n a b f z m d t b c x g h k c l 2 b a n e l i e g p f 13 v 14 l d q b l p x q k e g h e h c e 7 e 7 8 g b e 7 e 8 h 8 j x f j v h d m q e l 4 9 a b 7 9 a f e d e k 6 a 9 e b h e a c k f 9 b 6 8 b 9 a u l 8 e b a d c c 7 9 a 7 e g 7 f c 8 j 9 e a b 8 a e b 9 c 9 k a d d a 9 8 8 k a 8 7 6 7 9 8 6 b 9 9 b c g e a 8 7 l 4 a 5 6 8 a b 6 8 6 8 7 6 7 8 b 8 8 6 5 6 7 7 6 4 5 6 9 9 7 8 8 4 8 6 c 9 a 7 a 9 4 3 6 3 7 9 7 6 6 4 9 6 8 f 7 8 g b 7 7 7 k c 4 d b h b e g g c h q e g a m h m g f f d b b g d i a d h 9 b l 7 i q i 9 d n i o j k e a 1c k s g a s n d e i g z c j l k f h l j 11 j i h z 4 5 a 7 8 h a o d b 12 n 8 f i v d b a 9 i j c f c g c m c d e g b y p f 5 l n t a 7 f q 10 m b h 12 t s m 9 o e d b j 1b y x h 1o y o k c b j u 8 x c 11 v m r n i i b o b 7 a 9 c d 5 c 7 9 7 5 a 9 d 8 7 9 6 6 c 5 5 5 a 9 8 7 9 6 6 7 6 6 f c f f 6 8 8 8 9 e n 4 3 3 4 3 4 4 3 4 5 4 5 8 5 9 5 5 6 5 5 6 9 8 8 7 6 a a 9 6 6 5 5 6 7 8 8 6 8 7 8 7 9 8 8 7 6 8 7 a b 5 6 7 7 8 7 a 9 m 3 3 4 4 3 5 3 5 4 5 5 7 7 7 d 6 9 8 9 j 7 9 7 7 7 9 9 9 7 8 7 6 8 7 9 7 b 5 7 5 8 8 9 8 8 b a g e 4 4 4 4 3 4 3 5 5 4 4 4 4 4 5 4 5 5 4 5 3 o 4 5 g a c a d h u 4 5 5 6 4 5 6 4 5 5 4 5 6 3 5 4 4 5 3 8 4 3 5 5 3 5 5 4 4 4 q 9 9 a 7 9 a 9 a 5 7 9 5 6 7 5 8 6 9 6 5 7 4 9 8 7 8 7 6 4 a 7 4 9 7 8 b 7 4 7 4 8 9 6 5 8 5 9 5 7 9 6 6 5 7 n 3 4 3 5 6 7 5 9 5 7 6 6 8 7 6 5 5 4 4 5 6 5 7 4 4 7 5 8 5 5 5 j 5 9 5 9 5 8 6 9 5 7 5 5 5 5 2 5 4 5 5 5 a 5 a 5 6 5 7 6 4 6 2 6 5 6 5 5 4 5 5 6 6 5 8 5 6 o 4 3 5 4 4 5 6 7 4 4 3 4 4 3 6 5 6 5 5 4 2 5 4 6 4 6 3 3 3 3 3 5 2 4 4 3 4 3 4 6 3 3 4 6 6 b 4 5 6 6 4 4 5 3 5 5 4 6 8 9 8 4 6 7 3 4 5 8 7 5 7 8 7 6 6 4 3 5 5 6 6 5 4 7 6 5 5 5 6 5 7 3 4 4 5 t b a v a b i g g 11 b n t n g t d h q 18 s l g f z k 1d o m 11 q m t j h 11 12 n k w l o h a a g g h 9 a 1o v 18 f c g n 13 n 11 s x j d r c i c j c e o d r t 1n g e 1d c h e k m 1j m 15 j v 9 9 f q r e b d a f h 9 y w n 9 a q i b l m j j 14 c c q h k o o k o l p c d e c i e b v i f f a r a n e i 1j y i u d 10 l f 8 e y m w c r m k q b 1e h x s m s c g b f 9 7 c d 9 8 a 9 8 e b c 8 f e b c d 8 7 8 d g c 9 p 5 5 5 4 4 a 5 5 5 4 5 4 5 9 3 a 3 7 3 3 7 4 5 4 5 3 6 6 5 5 8 8 6 5 3 5 4 a 4 8 a b b 5 6 6 a 9 5 d 4 m 2 4 5 6 8 i 5 8 6 7 6 6 7 4 7 a 6 a 5 5 3 3 9 9 3 5 3 4 2 3 8 6 5 5 4 4 4 3 4 6 5 4 6 3 4 6 4 5 5 4 4 p 4 5 c 4 3 3 5 4 5 a 3 5 5 3 3 4 3 5 4 4 3 6 6 3 6 6 4 6 9 6 7 4 6 4 6 5 8 6 7 6 9 9 9 w 6 7 g 6 5 j 4 8 7 5 a 5 4 8 8 6 6 5 6 c 4 d 8 d 9 a i v 9 8 7 9 a 9 a d b 9 a e d 7 9 a 7 a 6 7 9 g c b 8 b e n 3 5 5 6 7 5 6 9 8 8 5 6 9 c 7 9 7 a 1y n 2 2 3 3 4 3 4 4 4 5 5 3 3 4 5 3 3 3 3 2 2 3 5 5 2 4 3 2 4 1c 3 3 3 3 3 5 5 3 4 3 3 5 5 5 4 4 5 6 4 3 9 5 4 4 a o 5 5 5 5 4 3 2 4 5 2 4 6 5 3 5 5 4 4 4 3 3 3 3 4 4 2 3 4 4 4 3 5 3 3 5 4 5 5 6 u c 8 9 b 7 7 9 8 6 8 6 9 7 8 5 6 5 a 6 f 7 7 8 6 9 a c 9 a a n 4 3 3 3 3 4 4 4 3 4 3 2 5 4 4 5 4 5 4 5 3 4 4 4 3 9 4 6 5 6 5 4 4 4 4 4 7 4 4 6 3 7 5 4 6 4 7 5 6 n 3 4 3 3 4 3 4 4 4 4 5 4 7 4 3 5 6 6 5 4 3 4 6 4 3 6 4 6 6 3 3 3 3 5 5 a e 9 f o 3 4 3 3 4 3 4 4 6 5 4 5 4 4 6 4 4 5 4 3 3 2 4 6 4 6 4 5 5 5 3 4 5 5 5 2 4 4 9 4 6 3 4 4 i c 3 4 5 3 3 4 3 2 3 3 3 3 2 3 2 4 3 4 3 4 3 3 5 4 3 3 3 3 3 2 4 4 4 3 3 6 4 3 4 3 4 n 5 4 4 5 4 4 5 3 4 3 4 4 4 4 3 3 4 4 5 3 4 5 4 5 3 4 5 i e 4 4 4 6 7 5 6 5 4 3 3 4 4 4 4 4 6 9 n 7 6 6 2 6 5 4 3 3 5 5 7 7 5 5 6 6 4 2 4 4 4 6 5 9 3 6 9 5 8 7 5 8 4 6 o 3 4 4 4 9 5 6 4 6 4 2 5 4 4 4 4 4 4 4 7 6 5 4 a o 4 3 3 4 3 7 a a f g 3 4 4 3 3 5 2 5 5 4 d d 4 2 5 4 3 5 4 3 4 3 3 3 3 4 2 5 o 3 4 4 4 3 7 3 5 3 3 5 5 3 4 5 4 6 5 p 5 3 3 4 5 5 4 3 3 4 3 3 3 4 3 7 5 5 5 5 5 4 6 4 4 m 2 3 4 4 6 3 6 6 4 5 4 6 4 c 9 6 7 7 5 6 7 c 5 5 4 5 5 3 3 o 4 3 5 5 5 5 4 3 4 4 4 2 5 4 3 b 4 7 e d 3 4 4 3 4 3 5 5 4 4 4 9 b 4 n 3 4 3 4 3 3 5 3 3 5 3 4 4 5 3 4 5 5 6 2 m 4 4 6 6 5 5 4 5 4 5 o 5 3 4 3 4 4 3 o 2 4 6 5 9 5 5 o 4 4 3 4 4 3 3 3 3 4 3 3 4 5 4 3 3 6 p 5 6 9 5 y 6 3 b i h b k q 5 4 5 4 a 8 8 o 3 4 3 4 5 5 5 7 4 6 m 3 6 9 9 6 6 6 4 5 4 o 4 4 5 6 4 6 7 m 5 d p 5 5 5 4 4 5 4 3 r 6 5 7 5 o 7 6 d r 6 7 4 7 4 5 q 4 a p 5 5 5 6 4 r a d p 7 6 6 6 p 3 5 7 p 4 6 8 7 q 3 3 7 b a',
    ORPH = [4, 10, 22, 23, 24, 26, 27, 32, 33, 37, 38, 45, 47, 53, 60, 64, 65, 80, 82, 86, 91];
  const dec = s => {
    let t = 0;
    return s.split(' ').map(x => (t += parseInt(x, 36)));
  };
  const PG = dec(PSTR),
    RB = dec(RSTR),
    HZ = RB.filter((_, i) => i % 4 === 0),
    JZ = RB.filter((_, i) => i % 8 === 0);
  const NAMEFIX = { 34: 'سبأ', 42: 'الشورى', 78: 'النبأ' };
  let N = 0,
    LP = null,
    TP = null,
    XS = null,
    XE = null,
    SS = null;
  /* ---------- المقادير: موضع كل آية بالأسطر من تخطيط المصحف المطبوع ---------- */
  function build() {
    const d = Q.data;
    N = d.u.length;
    SS = d.start.slice();
    const q = dec(LSTR);
    if (q.length !== N + 1) throw new Error('جدول الأسطر لا يطابق عدد الآيات');
    /* الرأس (اسم السورة والبسملة) سطران، وسطر واحد للفاتحة والتوبة؛ ويكون في كتلة أول آية فيها */
    const head = new Float64Array(N);
    for (let s = 1; s <= 114; s++) {
      const k = SS[s - 1],
        o = ORPH.includes(s) ? 1 : 0;
      head[k] += (s === 1 || s === 9 ? 1 : 2) - o;
      if (o) head[k - 1] += 1;
    }
    LP = new Float64Array(N + 1);
    TP = new Float64Array(N + 1);
    XS = new Float64Array(N);
    XE = new Float64Array(N);
    for (let k = 0; k <= N; k++) LP[k] = q[k] / 10;
    for (let k = 0; k < N; k++) TP[k + 1] = TP[k] + LP[k + 1] - LP[k] - head[k];
    /* أين يبدأ نص الآية وأين ينتهي بالأسطر من أول المصحف: بعد رأس السورة، وقبل سطر رأس السورة التالية إن وقع في آخر الصفحة */
    for (let s = 1; s <= 114; s++) XS[SS[s - 1]] += (s === 1 || s === 9 ? 1 : 2) - (ORPH.includes(s) ? 1 : 0);
    for (let k = 0; k < N; k++) {
      XS[k] += LP[k];
      XE[k] = LP[k + 1];
    }
    for (const s of ORPH) XE[SS[s - 1] - 1] -= 1;
  }
  async function init() {
    if (!LP) {
      await Q.load();
      build();
    }
  }
  const ready = () => !!LP;
  const bs = (A, k) => {
    let lo = 0,
      hi = A.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (A[m] <= k) lo = m;
      else hi = m - 1;
    }
    return lo;
  };
  const pageOf = k => bs(PG, k) + 1,
    hizbOf = k => bs(HZ, k) + 1,
    juzOf = k => bs(JZ, k) + 1,
    rubOf = k => bs(RB, k) + 1,
    surahOf = k => bs(SS, k) + 1;
  const pStart = p => PG[p - 1],
    pEnd = p => (p < 604 ? PG[p] - 1 : N - 1);
  const hizbR = h => [HZ[h - 1], h < 60 ? HZ[h] - 1 : N - 1],
    juzR = j => [JZ[j - 1], j < 30 ? JZ[j] - 1 : N - 1],
    surahR = s => [SS[s - 1], s < 114 ? SS[s] - 1 : N - 1],
    pageR = p => [pStart(p), pEnd(p)],
    rubR = r => [RB[r - 1], r < 240 ? RB[r] - 1 : N - 1];
  const lines = (a, b) => LP[b + 1] - LP[a],
    pages = (a, b) => (LP[b + 1] - LP[a]) / 15,
    tpages = (a, b) => (TP[b + 1] - TP[a]) / 15;
  const isPS = k => PG[bs(PG, k)] === k,
    isPE = k => k === N - 1 || isPS(k + 1);
  const sname = s => NAMEFIX[s] || Q.surahName(s);
  const sa = k => {
    const s = surahOf(k);
    return { s, a: k - SS[s - 1] + 1 };
  };
  const cntAyah = s => (s < 114 ? SS[s] : N) - SS[s - 1];
  /* ---------- الأرقام والكتابة ---------- */
  const D = (n, st) => (st && st.digits === 'en' ? String(n) : QAR(n));
  function num(s, n, st) {
    const x = D(n, st);
    return !st || !st.pos || st.pos === 'space' ? s + ' ' + x : st.pos === 'paren' ? s + ' (' + x + ')' : s + x;
  }
  /* من/إلى كما يكتبها المعلّم: السورة الكاملة باسمها، وداخل السورة الواحدة بالأرقام */
  function rangeTxt(a, b, st) {
    const A = sa(a),
      B = sa(b),
      whole = A.a === 1 && B.a === cntAyah(B.s);
    if (A.s === B.s) {
      if (whole) return [sname(A.s), sname(B.s)];
      return [num(sname(A.s), A.a, st), num(sname(B.s), B.a, st)];
    }
    return [
      A.a === 1 ? sname(A.s) : num(sname(A.s), A.a, st),
      B.a === cntAyah(B.s) ? sname(B.s) : num(sname(B.s), B.a, st)
    ];
  }
  /* موضع نص الدرس في المصحف المطبوع: الصفحة والسطر (١٥ سطرًا، وفي الصفحتين الأولى والثانية ثمانية) */
  const pageLine = g =>
    g < 8
      ? { p: 1, l: g + 1 }
      : g < 16
        ? { p: 2, l: g - 7 }
        : { p: 3 + Math.floor((g - 16) / 15), l: ((g - 16) % 15) + 1 };
  const where = (a, b) => ({
    from: pageLine(Math.floor(XS[a] + 1e-9)),
    to: pageLine(Math.max(Math.floor(XS[a] + 1e-9), Math.ceil(XE[b] - 1e-9) - 1))
  });
  function locTxt(a, b) {
    const { from: s, to: e } = where(a, b);
    if (s.p === e.p)
      return (
        'الصفحة ' + QAR(s.p) + (s.l === e.l ? ' السطر ' + QAR(s.l) : ' من السطر ' + QAR(s.l) + ' إلى السطر ' + QAR(e.l))
      );
    return 'من الصفحة ' + QAR(s.p) + ' السطر ' + QAR(s.l) + ' إلى الصفحة ' + QAR(e.p) + ' السطر ' + QAR(e.l);
  }
  /* مقدار مقروء: «صفحتان ونصف تقريبًا» */
  function amountTxt(a, b, unit) {
    if (unit === 'line') {
      /* الأسطر من تخطيط مصحف المدينة (١٥ سطرًا في الصفحة)، وبداية الآية وسط السطر تحسب كسرًا منه */
      const n = Math.max(1, Math.round(lines(a, b)));
      return n === 1 ? 'سطر واحد' : n === 2 ? 'سطران' : n <= 10 ? QAR(n) + ' أسطر' : QAR(n) + ' سطرًا';
    }
    const p = pages(a, b);
    if (p < 0.9) {
      const n = b - a + 1;
      return n === 1 ? 'آية واحدة' : n === 2 ? 'آيتان' : n <= 10 ? QAR(n) + ' آيات' : QAR(n) + ' آية';
    }
    const h = Math.round(p * 2) / 2,
      w = Math.floor(h),
      half = h - w ? ' ونصف' : '';
    const W = w === 1 ? 'صفحة' : w === 2 ? 'صفحتان' : w <= 10 ? QAR(w) + ' صفحات' : QAR(w) + ' صفحة';
    return W + half;
  }
  /* ---------- قراءة المواضع المكتوبة ---------- */
  const WN = { عم: 30, تبارك: 29, 'قد سمع': 28, الذاريات: 27, الاحقاف: 26 };
  const ORD = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
  function ordinal(n) {
    if (n <= 10) return ORD[n];
    const u = n % 10,
      t = Math.floor(n / 10),
      T = ['', 'عشر', 'العشرون', 'الثلاثون', 'الأربعون', 'الخمسون', 'الستون', 'السبعون', 'الثمانون', 'التسعون'];
    if (n < 20) return (u === 1 ? 'الحادي' : ORD[u]) + ' عشر';
    if (!u) return T[t];
    return (u === 1 ? 'الحادي' : ORD[u]) + ' و' + T[t];
  }
  const levelTitle = l => (l ? 'المستوى ' + ordinal(l.n) + (l.sfx ? ' ' + l.sfx : '') : '');
  const norm = t =>
    QNAT(String(t || ''))
      .replace(/[«»"']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  /* موضع واحد: يعيد ترتيب الآية، أو {error}. role: from (أول الشيء) أو to (آخره) */
  function pos(t, role = 'from') {
    let x = norm(t)
      .replace(/^(من|إلى|الى|حتى)\s+/, '')
      .replace(/[\s،,؛.]+$/, '')
      .trim();
    if (!x) return { error: 'الموضع فارغ.' };
    const edge = r => (role === 'to' ? r[1] : r[0]);
    let m;
    if ((m = x.match(/^(?:ال)?صفح[ةه]\s*(\d+)$/))) {
      const p = +m[1];
      return p >= 1 && p <= 604 ? { k: edge(pageR(p)) } : { error: 'رقم الصفحة بين ١ و٦٠٤.' };
    }
    if ((m = x.match(/^(?:ال)?جزء\s*(\d+)$/))) {
      const j = +m[1];
      return j >= 1 && j <= 30 ? { k: edge(juzR(j)) } : { error: 'رقم الجزء بين ١ و٣٠.' };
    }
    if ((m = x.match(/^(?:ال)?حزب\s*(\d+)$/))) {
      const h = +m[1];
      return h >= 1 && h <= 60 ? { k: edge(hizbR(h)) } : { error: 'رقم الحزب بين ١ و٦٠.' };
    }
    if ((m = x.match(/^(\d{1,3})\s*[:：]\s*(\d{1,3})$/))) {
      const s = +m[1],
        a = +m[2];
      return ay(s, a);
    }
    if ((m = x.match(/^(?:سور[ةه]\s*)?(.+?)\s*[:(،,]?\s*(?:الآية|الاية|آية|اية)?\s*(\d{1,3})\s*\)?$/))) {
      const s = Q.surahOf(m[1]);
      if (s) return ay(s, +m[2]);
    }
    const s = Q.surahOf(x.replace(/^سور[ةه]\s*/, ''));
    if (s) return { k: edge(surahR(s)) };
    return { error: 'لم أعرف الموضع «' + String(t).trim() + '». اكتب اسم السورة ورقم الآية، مثل: الحجرات ١٢.' };
  }
  function ay(s, a) {
    const n = cntAyah(s);
    if (a < 1 || a > n)
      return { error: 'سورة ' + sname(s) + ' فيها ' + QAR(n) + ' آية، فلا توجد الآية ' + QAR(a) + '.' };
    return { k: SS[s - 1] + a - 1 };
  }
  /* مدى: «من الحجرات ١٢ إلى الذاريات ٣٠» أو «الحجرات ١٢ - الذاريات ٣٠» أو «سورة الملك» أو «الصفحة ٥٠٢» */
  function range(t) {
    const x = norm(t).replace(/^من\s+/, '');
    if (!x) return { error: 'اكتب المدى، مثل: من الحجرات ١٢ إلى الذاريات ٣٠.' };
    const parts = x.split(/\s+(?:إلى|الى|حتى)\s+|\s*[-–—]\s*/);
    if (parts.length === 1) {
      const a = pos(x, 'from');
      if (a.error) return a;
      const b = pos(x, 'to');
      return { a: a.k, b: b.k };
    }
    if (parts.length !== 2) return { error: 'اكتب بداية واحدة ونهاية واحدة.' };
    let [f, e] = parts;
    const pf = f.match(/^(.*?)(\d+)$/);
    if (/^\d+$/.test(e) && pf && pf[1].trim()) e = pf[1].trim() + ' ' + e;
    const a = pos(f, 'from');
    if (a.error) return a;
    const b = pos(e, 'to');
    if (b.error) return b;
    if (b.k < a.k) return { a: a.k, b: b.k, error: 'النهاية قبل البداية.', back: true };
    return { a: a.k, b: b.k };
  }
  /** مدى مكتوب تنازليًا بين سورتين مختلفتين: «من المرسلات إلى الجن» هو الجن إلى المرسلات، يُمشى من المرسلات */
  function rangeBack(t) {
    const x = norm(t).replace(/^من\s+/, ''),
      parts = x.split(/\s+(?:إلى|الى|حتى)\s+|\s*[-–—]\s*/);
    if (parts.length !== 2) return null;
    const hi = pos(parts[0], 'to'),
      lo = pos(parts[1], 'from');
    if (hi.error || lo.error || lo.k > hi.k || surahOf(lo.k) === surahOf(hi.k)) return null;
    return { a: lo.k, b: hi.k };
  }
  /* المقرر: أحزاب أو أجزاء أو صفحات أو سور أو مدى، أو «المستوى ٨» (آخر ثمانية أحزاب) */
  function portion(t) {
    const x = norm(t)
      .replace(/^(?:ل|في\s+|على\s+)?لل(?=أحزاب|احزاب|حزب|أجزاء|اجزاء|جزء|مستو|صفح|سور)/, 'ال')
      .replace(/^ل(?=سور|جزء|حزب|صفح)/, '')
      .replace(/(^|[،,؛;]\s*|\s+و\s*)لل(?=حزب|جزء|سور)/g, '$1ال');
    if (!x) return { error: 'اكتب المقرر، مثل: الحزب ٥١، أو الأحزاب ٥٣ إلى ٦٠، أو المستوى ٨.' };
    let m,
      level = null,
      body = x;
    if ((m = x.match(/^(?:ال)?مستوى\s*(\d+)\s*(?:([ء-ي])(?=[\s:]|$))?\s*:?\s*(.*)$/))) {
      const n = +m[1];
      if (n < 1 || n > 60) return { error: 'رقم المستوى بين ١ و٦٠.' };
      level = { n, sfx: m[2] || '' };
      body = m[3].trim();
      if (!body) {
        if (level.sfx)
          return { error: 'اكتب أحزاب هذا المستوى بعده، مثل: المستوى ٣ ' + level.sfx + ': الأحزاب ٥٧ و٥٩ و٦٠.' };
        const units = Array.from({ length: n }, (_, i) => 61 - n + i);
        return {
          blocks: [[hizbR(61 - n)[0], N - 1]],
          level,
          label: labelOf(
            'hizb',
            units.map(u => ['hizb', u]),
            null
          ),
          kind: 'hizb',
          units: units.map(u => ['hizb', u])
        };
      }
    }
    const toks = body
      .split(/\s*[،,؛;]\s*|\s+و(?=\s*\d)|\s+و(?=ال|سور)/)
      .map(s => s.trim())
      .filter(Boolean);
    let kind = null,
      desc = false;
    const blocks = [],
      units = [];
    for (let tk of toks) {
      let k2 = null;
      const mm = tk.match(/^(?:ال)?(أحزاب|احزاب|حزب|أجزاء|اجزاء|جزء|صفحات|صفحة|صفحه|سورة|سوره|سور)(?=\s|\d|$)\s*(.*)$/);
      if (mm) {
        k2 = /حزب|حزاب/.test(mm[1]) ? 'hizb' : /جزء|جزاء/.test(mm[1]) ? 'juz' : /صفح/.test(mm[1]) ? 'page' : 'surah';
        tk = mm[2];
        kind = k2;
      } else if (/^\d/.test(tk)) k2 = kind;
      if (k2 === 'juz' && !/^\d/.test(tk)) {
        const w = WN[qn(tk).trim()];
        if (w) tk = String(w);
      }
      if (k2 && k2 !== 'surah') {
        if (!tk)
          return {
            error:
              k2 === 'hizb'
                ? 'اكتب رقم الحزب، مثل: الحزب ٥٣.'
                : k2 === 'juz'
                  ? 'اكتب رقم الجزء، مثل: الجزء ٣٠.'
                  : 'اكتب رقم الصفحة، مثل: الصفحة ٥٨٢.'
          };
        const r = tk.match(/^(\d+)(?:\s*(?:-|–|إلى|الى|حتى)\s*(\d+))?$/);
        if (!r) return { error: 'لم أفهم «' + tk + '».' };
        let a = +r[1],
          b = r[2] ? +r[2] : a;
        if (b < a) {
          [a, b] = [b, a];
          desc = true;
        }
        const max = k2 === 'hizb' ? 60 : k2 === 'juz' ? 30 : 604;
        if (a < 1 || b > max)
          return {
            error:
              k2 === 'hizb' ? 'رقم الحزب بين ١ و٦٠.' : k2 === 'juz' ? 'رقم الجزء بين ١ و٣٠.' : 'رقم الصفحة بين ١ و٦٠٤.'
          };
        for (let i = a; i <= b; i++) units.push([k2, i]);
        const R = k2 === 'hizb' ? hizbR : k2 === 'juz' ? juzR : pageR;
        blocks.push([R(a)[0], R(b)[1]]);
        continue;
      }
      if (!tk) return { error: 'اكتب اسم السورة بعد كلمة «سورة».' };
      const r = range(tk);
      if (r.error) {
        const d = r.back ? rangeBack(tk) : null;
        if (!d) return { error: r.error };
        blocks.push([d.a, d.b]);
        units.push(['range', 0]);
        desc = true;
        continue;
      }
      blocks.push([r.a, r.b]);
      units.push(['range', 0]);
    }
    if (!blocks.length) return { error: 'اكتب المقرر.' };
    blocks.sort((p, q) => p[0] - q[0]);
    const mg = [];
    for (const b of blocks) {
      const l = mg[mg.length - 1];
      if (l && b[0] <= l[1] + 1) l[1] = Math.max(l[1], b[1]);
      else mg.push(b.slice());
    }
    const kinds = [...new Set(units.map(u => u[0]))],
      k1 = kinds.length === 1 ? kinds[0] : 'range';
    return { blocks: mg, level, label: labelOf(k1, units, mg, desc), kind: k1, units, desc };
  }
  function labelOf(kind, units, blocks, desc) {
    const U = [...new Set(units.filter(u => u[0] === kind).map(u => u[1]))].sort((a, b) => a - b);
    if ((kind === 'hizb' || kind === 'juz' || kind === 'page') && U.length) {
      const one = kind === 'hizb' ? 'الحزب' : kind === 'juz' ? 'الجزء' : 'الصفحة',
        many = kind === 'hizb' ? 'الأحزاب' : kind === 'juz' ? 'الأجزاء' : 'الصفحات';
      if (U.length === 1) return one + ' (' + QAR(U[0]) + ')';
      const cont = U.every((v, i) => !i || v === U[i - 1] + 1);
      return many + ' (' + (cont ? QAR(U[0]) + '–' + QAR(U[U.length - 1]) : U.map(QAR).join('، ')) + ')';
    }
    /* ما كُتب تنازليًا يُسمّى كما كُتب: «من المرسلات إلى الجن» */
    return (desc ? blocks.slice().reverse() : blocks)
      .map(([a, b]) => {
        const [f, t] = rangeTxt(a, b);
        return f === t ? 'سورة ' + f : desc ? 'من ' + t + ' إلى ' + f : 'من ' + f + ' إلى ' + t;
      })
      .join('، ');
  }
  /* ---------- المد والجزر (طريقة الشيخ محمد الحوطي رحمه الله) ----------
    المقاطع على شبكة صفحات تبدأ من أول الجزء: صفحتان للمقطع في الأحزاب وخمس في الأجزاء.
    الجزء الصغير في طرفي المقرر (أقل من نصف مقطع) يُضم إلى جاره. */
  function maddBounds(a, b, u) {
    const cand = new Set();
    for (let j = juzOf(a); j <= juzOf(b); j++) {
      const [ja, jb] = juzR(j);
      let p = pageOf(ja);
      const pe = pageOf(jb);
      if (pStart(p) !== ja && u <= 2) p++;
      const st = [];
      for (let q = p; q <= pe; q += u) st.push(q);
      if (st.length > 1 && pe - st[st.length - 1] + 1 < u) st.pop();
      cand.add(ja);
      st.forEach(q => cand.add(Math.max(pStart(q), ja)));
    }
    const B = [...cand].filter(k => k > a && k <= b).sort((x, y) => x - y);
    if (B.length && pages(a, B[0] - 1) < u / 2) B.shift();
    if (B.length && pages(B[B.length - 1], b) < u / 2) B.pop();
    return B;
  }
  /* زيادة مقدار المراجعة بكثرة المرور: كل استرجاع ناجح يقوّي الحفظ ويسهّل القراءة (أثر التباعد والطلاقة)،
     فالمقطع الذي مرّ عليه الطالب مرات أكثر يُراجع مع مقاطع أكثر في الدرس الواحد.
     القواعد يكتبها المعلّم لكل طالب: [بعد كم مرة، كم مقطعًا]. وهذه الجاهزة نقطة بداية */
  const GROW = {
    off: [],
    gentle: [
      [6, 3],
      [12, 4]
    ],
    medium: [
      [4, 3],
      [8, 4],
      [14, 6]
    ],
    fast: [
      [3, 3],
      [6, 4],
      [10, 6],
      [15, 8]
    ]
  };
  /** يفحص قواعد المعلّم: [[مرات، مقاطع]…] من حقول. يعيد {rules} مرتبة أو {error} */
  function checkRules(R) {
    const out = [],
      errs = [];
    (R || []).forEach(([t, k], i) => {
      const q = 'القاعدة ' + QAR(i + 1) + ': ';
      if (!(t >= 1)) errs.push(q + 'عدد المرات من ١ فأكثر.');
      else if (!(k >= 2 && k <= 20)) errs.push(q + 'عدد المقاطع بين ٢ و٢٠.');
      else if (out.some(r => r[0] === t)) errs.push(q + 'عدد المرات ' + QAR(t) + ' مكتوب في قاعدة قبلها.');
      else out.push([Math.round(t), Math.round(k)]);
    });
    if (errs.length) return { error: errs.join(' ') };
    return { rules: out.sort((a, b) => a[0] - b[0]) };
  }
  /** القواعد نصًا، سطرًا لكل قاعدة */
  const rulesTxt = R =>
    R.map(
      ([t, k]) =>
        (t === 1 ? 'بعد مرة' : t === 2 ? 'بعد مرتين' : 'بعد ' + QAR(t) + (t <= 10 ? ' مرات' : ' مرة')) +
        ': ' +
        QAR(k) +
        (k <= 10 ? ' مقاطع' : ' مقطعًا')
    ).join('، ');
  /** grow: {rules: [[مرات، مقاطع]…] أو speed، min: تبدأ الزيادة من هذا العدد من المقاطع، cap، sz} */
  const rulesOf = g => (g && Array.isArray(g.rules) ? g.rules : g && GROW[g.speed]) || [];
  const growOn = (n, g) => {
    if (!rulesOf(g).length) return false;
    const min = g.min != null ? +g.min : g.when === 'always' ? 0 : 9;
    return n >= min;
  };
  /* ترتيب الدروس: يبدأ بآخر مقطع، ثم يرجع مقطعًا مقطعًا ويربط ما بعده أزواجًا، ثم الأزواج من الأول، ثم النصفان، ثم المقرر كاملًا.
     grow: {speed, when, cap: أقصى صفحات درس المراجعة، sz: صفحات كل مقطع} */
  function maddPattern(n, halves, grow) {
    if (n <= 1) return [[1, 1]];
    const R = [],
      on = growOn(n, grow),
      seen = new Array(n + 2).fill(0),
      want = c => rulesOf(grow).reduce((k, [t, m]) => (c >= t ? m : k), 2),
      pairs = f => {
        if (!on) {
          for (let i = f; i <= n; i += 2) R.push([i, Math.min(i + 1, n)]);
          return;
        }
        /* من الأقرب إلى الأبعد: يكبر المقطع بعدد مرات المرور، ولا يتجاوز السقف إلا الزوج الأصلي */
        const cap = +grow.cap > 0 ? +grow.cap : Infinity,
          sz = grow.sz || [];
        for (let i = f; i <= n;) {
          const k = want(seen[i]);
          let j = Math.min(n, i + 1),
            pg = (sz[i - 1] || 0) + (sz[j - 1] || 0);
          while (j < n && j - i + 1 < k && pg + (sz[j] || 0) <= cap) pg += sz[j++] || 0;
          R.push([i, j]);
          for (let x = i; x <= j; x++) seen[x]++;
          i = j + 1;
        }
      };
    R.push([n, n]);
    seen[n]++;
    for (let k = n - 1; k >= 1; k--) {
      R.push([k, k]);
      seen[k]++;
      pairs(k + 1);
    }
    pairs(1);
    if (n >= 5) {
      const h = halves === 'more-first' ? Math.ceil(n / 2) : Math.floor(n / 2);
      R.push([1, h], [h + 1, n]);
    }
    R.push([1, n]);
    return R.filter((r, i) => !i || r[0] !== R[i - 1][0] || r[1] !== R[i - 1][1]);
  }
  function madd(a, b, o = {}) {
    const u = o.u || (pages(a, b) > 14 ? 5 : 2),
      B = o.bounds || maddBounds(a, b, u),
      S = [a, ...B, b + 1],
      segs = S.slice(0, -1).map((s, i) => [s, S[i + 1] - 1]);
    const pat =
      o.pattern || maddPattern(segs.length, o.halves, o.grow && { ...o.grow, sz: segs.map(([x, y]) => pages(x, y)) });
    return { segs, rows: pat.map(([i, j]) => ({ a: segs[i - 1][0], b: segs[j - 1][1], seg: [i, j] })), u };
  }
  const LET = 'أبجدهوزحطيكلمنسعفصقرشتثخذضظغ';
  const segName = i => LET[i - 1] || QAR(i);
  /* ---------- التقسيم بالتساوي: صفحات كاملة متساوية العدد، والزائد للدروس الأولى أو الأخيرة بترتيب حفظ الطالب ---------- */
  function unitsOf(a, b) {
    const U = [a];
    for (let p = pageOf(a) + 1; p <= pageOf(b); p++) U.push(pStart(p));
    if (U.length > 1 && !isPS(a) && tpages(a, U[1] - 1) < 0.5) U.splice(1, 1);
    if (U.length > 1 && !isPE(b) && tpages(U[U.length - 1], b) < 0.5) U.pop();
    return U;
  }
  function share(sizes, n) {
    const tot = sizes.reduce((x, y) => x + y, 0),
      raw = sizes.map(s => (n * s) / tot);
    let c = raw.map(r => Math.max(1, Math.floor(r)));
    while (c.reduce((x, y) => x + y, 0) < n) {
      let bi = 0,
        bv = -1e9;
      raw.forEach((r, i) => {
        const v = r - c[i];
        if (v > bv) {
          bv = v;
          bi = i;
        }
      });
      c[bi]++;
    }
    while (c.reduce((x, y) => x + y, 0) > n) {
      let bi = -1,
        bv = 1e9;
      raw.forEach((r, i) => {
        const v = r - c[i];
        if (c[i] > 1 && v < bv) {
          bv = v;
          bi = i;
        }
      });
      if (bi < 0) break;
      c[bi]--;
    }
    return c;
  }
  function cutLen(a, b, c) {
    const out = [];
    let s = a;
    const L0 = LP[a],
      L = LP[b + 1] - L0;
    for (let i = 1; i < c; i++) {
      const t = L0 + (L * i) / c;
      let k = s + 1,
        best = -1,
        bd = 1e9;
      for (; k <= b; k++) {
        const d = Math.abs(LP[k] - t);
        if (d < bd) {
          bd = d;
          best = k;
        } else if (LP[k] > t) break;
      }
      if (best <= s || best > b - (c - i - 1)) best = Math.min(b, s + 1);
      if (best > b) break;
      out.push([s, best - 1]);
      s = best;
    }
    out.push([s, b]);
    return out;
  }
  function snapSurah(k, lim) {
    const s = surahOf(k);
    if (SS[s - 1] === k) return k;
    const prev = SS[s - 1],
      next = s < 114 ? SS[s] : null;
    let best = k,
      bd = lim;
    const dp = pages(prev, k - 1);
    if (dp <= bd) {
      bd = dp;
      best = prev;
    }
    if (next != null) {
      const dn = pages(k, next - 1);
      if (dn < bd) {
        bd = dn;
        best = next;
      }
    }
    return best;
  }
  /* ---------- مقادير الدروس والصفحات الزائدة ---------- */
  /** الزيادة موزعة على الخطة: k درسًا متباعدة بالتساوي */
  const spreadAt = (j, k, n) => Math.floor(((j + 1) * k) / n + 0.5) > Math.floor((j * k) / n + 0.5);
  /** مقادير الدروس بترتيبها، بالصفحات. base: مقدار الدرس (٠ أو فارغ: أكبر عدد صفحات كاملة).
      الصفحات الزائدة = المقرر − base × n، وتُقسم بالتساوي على الدروس التي فيها الزيادة:
      where: spread موزعة على الخطة، start الأولى، end الأخيرة، all كلها، chosen دروس بأرقامها (chosen).
      step: ما يُزاد على الدرس الواحد تقريبًا، فعدد الدروس التي فيها الزيادة = الزائد ÷ step */
  function amounts(T, n, o = {}) {
    const auto = !(+o.base > 0),
      base = auto ? (T >= n ? Math.floor(T / n + 1e-9) : T / n) : +o.base,
      extra = Math.max(0, T - base * n);
    let recv = [];
    if (extra > 0.05) {
      if (o.where === 'chosen')
        recv = [...new Set((o.chosen || []).map(x => Math.round(x) - 1))]
          .filter(j => j >= 0 && j < n)
          .sort((x, y) => x - y);
      else {
        const k = o.where === 'all' ? n : Math.min(n, Math.max(1, Math.round(extra / (+o.step > 0 ? +o.step : 1))));
        for (let j = 0; j < n; j++)
          if (o.where === 'start' ? j < k : o.where === 'end' ? j >= n - k : k === n || spreadAt(j, k, n)) recv.push(j);
      }
      if (!recv.length) recv = [...Array(n).keys()];
    }
    const add = recv.length ? extra / recv.length : 0,
      A = new Array(n).fill(base);
    recv.forEach(j => (A[j] += add));
    return { T, n, base, auto, extra, recv, add, A };
  }
  /* ---------- بدايات الدروس: أوائل السور والأرباع والصفحات ---------- */
  /** بدايات الدروس الممكنة ورتبها (الأصغر أفضل): أول سورة ٠، أول ربع ١، أول صفحة ٢، أي آية ٣.
      ومع تفضيل أوائل السور: يزيد ٣ إن بدأ الدرس ببقية سورة أقل من صفحة، و٢ إن انتهى الذي قبله بأول سورة أقل من نصف صفحة */
  function cands(a, b, o, ayahs) {
    const ty = new Map();
    if (ayahs) for (let k = a + 1; k <= b; k++) ty.set(k, 3);
    for (let p = pageOf(a) + 1; p <= pageOf(b); p++) ty.set(pStart(p), 2);
    if (o.rub) for (const k of RB) if (k > a && k <= b) ty.set(k, 1);
    if (o.sur) for (let s = surahOf(a) + 1; s <= surahOf(b); s++) ty.set(SS[s - 1], 0);
    const bad = k => {
      const s = surahOf(k),
        s0 = SS[s - 1];
      if (s0 === k) return 0;
      const s1 = s < 114 ? SS[s] - 1 : N - 1;
      return (pages(k, s1) < 1 ? 3 : 0) + (pages(s0, k - 1) < 0.5 ? 2 : 0);
    };
    const X = [a, ...[...ty.keys()].sort((x, y) => x - y), b + 1];
    return { X, ty: X.map(k => (ty.get(k) ?? 2) + (o.sur ? bad(k) : 0)) };
  }
  /** أفضل تقسيم (برمجة ديناميكية على نقاط البداية): أقل مجموع لرتب البدايات، ثم أقرب المقادير إلى t.
      LO وHI: أصغر كل درس وأكبره بالصفحات (null: بلا حد) */
  function cutDP(a, C, t, LO, HI, M) {
    const X = C.X,
      K = X.length,
      n = t.length;
    if (K - 1 < n) return null;
    const cum = X.map(k => (LP[k] - LP[a]) / 15);
    let f = new Float64Array(K).fill(Infinity);
    f[0] = 0;
    const back = [];
    for (let j = 0; j < n; j++) {
      const g = new Float64Array(K).fill(Infinity),
        bk = new Int32Array(K).fill(-1),
        lo = LO ? LO[j] - 1e-9 : -Infinity,
        hi = HI ? HI[j] + 1e-9 : 2 * t[j] + 2;
      for (let c = j + 1; c <= K - n + j; c++) {
        if (j === n - 1 && c !== K - 1) continue;
        const pc = c < K - 1 ? C.ty[c] * M : 0;
        for (let c2 = c - 1; c2 >= j; c2--) {
          const sz = cum[c] - cum[c2];
          if (sz > hi) break;
          if (sz < lo || f[c2] === Infinity) continue;
          const d = sz - t[j],
            v = f[c2] + d * d + pc;
          if (v < g[c]) {
            g[c] = v;
            bk[c] = c2;
          }
        }
      }
      back.push(bk);
      f = g;
    }
    if (f[K - 1] === Infinity) return null;
    const out = [];
    for (let j = n - 1, c = K - 1; j >= 0; j--) {
      const c2 = back[j][c];
      out.push([X[c2], X[c] - 1]);
      c = c2;
    }
    return out.reverse();
  }
  /** مدى متصل بمقادير t (بترتيب المصحف)، وex: الدروس التي فيها الزيادة.
      يبدأ الدرس من أول سورة أو أول ربع إن طُلب، ولا يزيد أو ينقص عن مقداره أكثر من W صفحة،
      ولا أكثر مما يلزم لو بدأت الدروس من أوائل الصفحات وحدها. والدرس الذي فيه الزيادة يبقى أكبر من الذي ليس فيه */
  function cutAmounts(a, b, t, ex, o) {
    const n = t.length,
      ayahs = o.fall === 'ayah' || pageOf(b) - pageOf(a) < n - 1,
      C0 = cands(a, b, {}, ayahs),
      base = cutDP(a, C0, t, null, null, 0);
    if (!base) return null;
    const D0 = Math.max(...base.map(([x, y], j) => Math.abs(pages(x, y) - t[j]))),
      W = Math.max(Math.max(0, +o.W || 0), D0) + 1e-6,
      C = cands(a, b, o, ayahs),
      M = 1e5;
    let R = null;
    if (ex.some(Boolean) && ex.some(x => !x)) {
      const tp = Math.max(...t.filter((_, j) => !ex[j])),
        te = Math.min(...t.filter((_, j) => ex[j])),
        m = Math.min(W, (te - tp) / 2 - 1e-3);
      if (m > 0)
        R = cutDP(
          a,
          C,
          t,
          t.map((x, j) => x - (ex[j] ? m : W)),
          t.map((x, j) => x + (ex[j] ? W : m)),
          M
        );
    }
    return (
      R ||
      cutDP(
        a,
        C,
        t,
        t.map(x => x - W),
        t.map(x => x + W),
        M
      ) ||
      base
    );
  }
  /** بداية الدرس: ٢ أول سورة، ١ أول ربع، ٠ أول صفحة، -١ داخل الصفحة */
  const startKind = k => (sa(k).a === 1 ? 2 : RB[bs(RB, k)] === k ? 1 : isPS(k) ? 0 : -1);
  /* ---------- الأذكى: يختار البرنامج الدروس التي فيها الزيادة لتبدأ الدروس بأوائل السور والأرباع ---------- */
  /** n درسًا متصلة من a إلى b، منها k بمقدار L0 + add والباقي بمقدار L0، ويختار البرنامج أيّها الأكبر:
      أقل مجموع لرتب البدايات، ثم أقرب المقادير. الأكبر يبقى أكبر من الأصغر، ولا يزيد درس أو ينقص عن مقداره أكثر من W،
      ولا يبتعد آخر كل درس عن موضعه المنتظر أكثر من صفحتين تقريبًا. يعيد {R, big} (big بترتيب المصحف) أو null */
  function cutSmart(a, b, n, L0, add, k, W, o) {
    if (!(add > 0) || k <= 0 || k >= n) return null;
    const C = cands(a, b, o, o.fall === 'ayah' || pageOf(b) - pageOf(a) < n - 1),
      X = C.X,
      K = X.length,
      L1 = L0 + add,
      m = Math.min(W, add / 2 - 1e-3),
      DL = Math.max(2, W + add),
      B = Math.floor((2 * DL) / add) + 2,
      MM = 1e5;
    if (K - 1 < n || m <= 0 || n * K * B > 8e6) return null;
    const cum = X.map(x => (LP[x] - LP[a]) / 15),
      lo = (j, c) => Math.ceil((cum[c] - j * L0 - DL) / add - 1e-9);
    let f = new Float64Array(K * B).fill(Infinity);
    f[-lo(0, 0)] = 0;
    const back = [],
      typ = [];
    for (let j = 0; j < n; j++) {
      const g = new Float64Array(K * B).fill(Infinity),
        bk = new Int32Array(K * B).fill(-1),
        tp = new Uint8Array(K * B);
      for (let c = j + 1; c <= K - n + j; c++) {
        if (j === n - 1 && c !== K - 1) continue;
        const pc = c < K - 1 ? C.ty[c] * MM : 0,
          l1 = lo(j + 1, c),
          bMin = Math.max(0, k - (n - j - 1)),
          bMax = Math.min(j + 1, k);
        for (let c2 = c - 1; c2 >= j; c2--) {
          const sz = cum[c] - cum[c2];
          if (sz > L1 + W + 1e-9) break;
          const sm = sz >= L0 - W - 1e-9 && sz <= L0 + m + 1e-9,
            bg = sz >= L1 - m - 1e-9 && sz <= L1 + W + 1e-9;
          if (!sm && !bg) continue;
          const l0 = lo(j, c2),
            ds = (sz - L0) * (sz - L0) + pc,
            dg = (sz - L1) * (sz - L1) + pc;
          for (let q = 0; q < B; q++) {
            const v0 = f[c2 * B + q];
            if (v0 === Infinity) continue;
            const bb = l0 + q;
            for (let t = 0; t < 2; t++) {
              if (!(t ? bg : sm)) continue;
              const b2 = bb + t,
                q2 = b2 - l1;
              if (b2 < bMin || b2 > bMax || q2 < 0 || q2 >= B) continue;
              const v = v0 + (t ? dg : ds),
                ix = c * B + q2;
              if (v < g[ix]) {
                g[ix] = v;
                bk[ix] = c2;
                tp[ix] = t;
              }
            }
          }
        }
      }
      back.push(bk);
      typ.push(tp);
      f = g;
    }
    const qe = k - lo(n, K - 1);
    if (qe < 0 || qe >= B || f[(K - 1) * B + qe] === Infinity) return null;
    const R = [],
      big = [];
    for (let j = n - 1, c = K - 1, bb = k; j >= 0; j--) {
      const ix = c * B + (bb - lo(j + 1, c)),
        c2 = back[j][ix];
      R.push([X[c2], X[c] - 1]);
      if (typ[j][ix]) big.push(j);
      bb -= typ[j][ix];
      c = c2;
    }
    return { R: R.reverse(), big: big.sort((x, y) => x - y) };
  }
  /** التقسيم بالتساوي: بمقادير الدروس والصفحات الزائدة وبداية الدرس (o.where)، أو كما كان قبلها.
      يعيد الدروس بترتيبها، ومعها dev: أكثر ما زاد درس أو نقص عن مقداره، وrecv: الدروس التي فيها الزيادة */
  /* ---------- المقرر التنازلي: من آخره سورةً سورة، وآيات كل سورة بترتيبها ----------
     القطعة: ما في المقرر من سورة واحدة. تُمشى القطع من أعلى سورة إلى أدناها، وآيات كل قطعة من أولها.
     والدرس إما داخل قطعة واحدة، وإما قطع كاملة متجاورة في المصحف: فلا يجمع بقية سورة وأول التي قبلها. */
  function descPieces(blocks) {
    const out = [];
    for (const [a, b] of blocks)
      for (let s = surahOf(a); s <= surahOf(b); s++) {
        const [x, y] = surahR(s);
        out.push([Math.max(a, x), Math.min(b, y)]);
      }
    return out.sort((p, q) => surahOf(q[0]) - surahOf(p[0]) || p[0] - q[0]);
  }
  /** القطعة i متصلة بالتي بعدها في المشي: آخر التالية يسبق أول i مباشرة في المصحف */
  const dLink = (P, i) => i + 1 < P.length && P[i + 1][1] + 1 === P[i][0];
  /** أول القطعة التي فيها الآية k، أو k إن لم تكن في قطعة */
  function pieceStart(P, k) {
    const q = P.find(x => x[0] <= k && k <= x[1]);
    return q ? q[0] : k;
  }
  /** التقسيم التنازلي إلى n درسًا: يختار التطبيق أي قطع تُضم في درس، وأيها يُقطع، لتقارب الدروس مقدارها.
      لا ينتقل درس من بقية سورة إلى سورة أخرى. يعيد الدروس بترتيب المشي، وفيه dev وrecv كالتقسيم العادي */
  function descSplit(blocks, n, o = {}) {
    const P = descPieces(blocks),
      m = P.length,
      sz = P.map(([a, b]) => pages(a, b)),
      T = sz.reduce((x, y) => x + y, 0),
      INF = 1e18;
    n = Math.max(1, Math.round(n));
    const t = T / n,
      cap = P.map(([a, b]) => b - a + 1),
      f = Array.from({ length: m + 1 }, () => new Float64Array(n + 1).fill(INF)),
      how = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(null));
    f[0][0] = 0;
    for (let i = 0; i < m; i++)
      for (let j = 0; j < n; j++) {
        const c0 = f[i][j];
        if (c0 >= INF) continue;
        /* قطعة تُقطع إلى c درسًا متساوية، وc = ١ قطعة كاملة وحدها */
        const cm = Math.min(n - j, cap[i], Math.max(2, Math.ceil(sz[i] / t) + 2));
        for (let c = 1; c <= cm; c++) {
          const v = c0 + c * (sz[i] / c - t) ** 2;
          if (v < f[i + 1][j + c]) {
            f[i + 1][j + c] = v;
            how[i + 1][j + c] = [i, j, 1, c];
          }
        }
        /* قطع كاملة متجاورة في درس واحد */
        let s = sz[i],
          u = i;
        while (dLink(P, u) && s < 2.5 * t) {
          u++;
          s += sz[u];
          const v = c0 + (s - t) ** 2;
          if (v < f[u + 1][j + 1]) {
            f[u + 1][j + 1] = v;
            how[u + 1][j + 1] = [i, j, 2, u];
          }
        }
      }
    let jn = n;
    while (jn > 0 && f[m][jn] >= INF) jn--;
    const out = [];
    let dev = 0;
    const put = R => {
      R.forEach(r => (dev = Math.max(dev, Math.abs(pages(r[0], r[1]) - t))));
      out.push(...R);
    };
    if (jn < 1) {
      /* عدد الدروس أقل من عدد القطع المتصلة: كل متصلة في درس */
      for (let i = 0; i < m;) {
        let u = i;
        while (dLink(P, u)) u++;
        put([[P[u][0], P[i][1]]]);
        i = u + 1;
      }
    } else {
      const ops = [];
      for (let i = m, j = jn; i > 0;) {
        const h = how[i][j];
        ops.push(h);
        i = h[0];
        j = h[1];
      }
      ops.reverse();
      for (const [i, , kind, x] of ops) {
        if (kind === 2) put([[P[x][0], P[i][1]]]);
        else {
          const [a, b] = P[i];
          put(x === 1 ? [[a, b]] : split([[a, b]], x, { where: 'all', W: o.W, sur: o.sur, rub: o.rub, fall: o.fall }));
        }
      }
    }
    out.dev = dev;
    out.recv = [];
    return out;
  }
  function split(blocks, n, o = {}) {
    if (o.desc) return descSplit(blocks, n, o);
    if (o.where == null) return splitOld(blocks, n, o);
    const sz = blocks.map(([a, b]) => pages(a, b)),
      c = share(sz, n),
      am = amounts(
        sz.reduce((x, y) => x + y, 0),
        n,
        o
      ),
      smart = o.where === 'smart' && am.recv.length > 0 && am.recv.length < n && am.add >= 0.25,
      W = Math.max(0, +o.W || 0),
      out = [],
      bigM = [];
    let A = am.A.slice(),
      ex = A.map((_, j) => am.recv.includes(j));
    if (o.reverse) {
      A.reverse();
      ex.reverse();
    }
    let at = 0,
      dev = 0;
    blocks.forEach(([a, b], i) => {
      const m = c[i];
      let R = null,
        t = null,
        big = [];
      if (smart) {
        /* في كل جزء متصل من المقرر: عدد دروسه التي فيها الزيادة بقدر صفحاته الزائدة */
        const kb = Math.max(0, Math.min(m, Math.round((sz[i] - am.base * m) / am.add))),
          sc = sz[i] / (am.base * m + am.add * kb),
          L0 = am.base * sc,
          ad = am.add * sc;
        for (const w of [W, W + 0.5, W + 1]) {
          const r = cutSmart(a, b, m, L0, ad, kb, w, o);
          if (r) {
            R = r.R;
            big = r.big;
            t = R.map((_, j) => (big.includes(j) ? L0 + ad : L0));
            break;
          }
        }
        if (!R) {
          /* إن لم يتيسر: موزعة على الخطة */
          const eb = [...Array(m).keys()].map(j => kb === m || (kb > 0 && spreadAt(j, kb, m)));
          t = eb.map(x => (x ? L0 + ad : L0));
          R = cutAmounts(a, b, t, eb, o) || cutLen(a, b, m);
          big = eb.map((x, j) => (x ? j : -1)).filter(j => j >= 0);
        }
      } else {
        const tb = A.slice(at, at + m),
          sc = sz[i] / tb.reduce((x, y) => x + y, 0),
          eb = ex.slice(at, at + m);
        t = tb.map(x => x * sc);
        R = cutAmounts(a, b, t, eb, o) || cutLen(a, b, m);
        big = eb.map((x, j) => (x ? j : -1)).filter(j => j >= 0);
      }
      R.forEach(([x, y], j) => (dev = Math.max(dev, Math.abs(pages(x, y) - t[j]))));
      big.forEach(j => bigM.push(at + j));
      out.push(...R);
      at += m;
    });
    /* dev: أكثر ما زاد درس أو نقص عن مقداره بالصفحات، ليعرف المعلّم إن تجاوز ما كتبه */
    const res = o.reverse ? out.reverse() : out;
    res.dev = dev;
    res.recv = bigM.map(j => (o.reverse ? n - 1 - j : j)).sort((x, y) => x - y);
    return res;
  }
  /** كما كان قبل الإصدار الذي فيه مقدار الدرس: بأوائل الصفحات، والزائد صفحة صفحة (تُصنع به خطط المعلّم القديمة كما كتبها) */
  function splitOld(blocks, n, o = {}) {
    const sz = blocks.map(([a, b]) => pages(a, b)),
      c = share(sz, n),
      out = [];
    /* «الزائد في الدروس الأولى أو الأخيرة» بترتيب الدروس نفسه: إن بدأ الطالب من آخر المقرر صار أول دروسه آخرَ المقرر في المصحف */
    const xs = (o.extra === 'start') !== !!o.reverse;
    blocks.forEach(([a, b], i) => {
      const U = unitsOf(a, b),
        m = c[i];
      let R;
      if (U.length < m) R = cutLen(a, b, m);
      else {
        const q = Math.floor(U.length / m),
          r = U.length % m,
          S = [];
        let at = 0;
        for (let j = 0; j < m; j++) {
          S.push(U[at]);
          const plus = o.extra === 'spread' ? spreadAt(o.reverse ? m - 1 - j : j, r, m) : xs ? j < r : j >= m - r;
          at += q + (plus ? 1 : 0);
        }
        let st = S.slice(1);
        if (o.snap) st = st.map(k => snapSurah(k, o.snapLim || 0.4));
        st = [...new Set(st)].filter(k => k > a && k <= b).sort((x, y) => x - y);
        const P = [a, ...st, b + 1];
        R = P.slice(0, -1).map((s, j) => [s, P[j + 1] - 1]);
      }
      out.push(...R);
    });
    return o.reverse ? out.reverse() : out;
  }
  /* ---------- مقدار ثابت لكل درس ---------- */
  function byAmount(blocks, amt, unit, o = {}) {
    const out = [],
      rv = !!o.reverse;
    amt = Math.max(0.05, +amt || 1);
    /* من آخر المقرر يُعدّ المقدار من آخره، فيأتي الدرس الناقص آخرَ الدروس لا أولها */
    for (const [a, b] of rv ? blocks.slice().reverse() : blocks) {
      const R = [];
      const fin = F => R.push(...(rv ? F.reverse() : F));
      if (unit === 'ayah') {
        const n = Math.max(1, Math.round(amt));
        if (rv) for (let e = b; e >= a; e -= n) R.push([Math.max(a, e - n + 1), e]);
        else for (let s = a; s <= b; s += n) R.push([s, Math.min(b, s + n - 1)]);
      } else if (unit === 'surah') {
        const n = Math.max(1, Math.round(amt));
        if (rv) {
          let e = b;
          while (e >= a) {
            let s = e,
              c = 0;
            while (s >= a && c < n) {
              s = Math.max(a, surahR(surahOf(s))[0]) - 1;
              c++;
            }
            R.push([s + 1, e]);
            e = s;
          }
        } else {
          let s = a;
          while (s <= b) {
            let e = s,
              c = 0;
            while (e <= b && c < n) {
              e = Math.min(b, surahR(surahOf(e))[1]) + 1;
              c++;
            }
            R.push([s, e - 1]);
            s = e;
          }
        }
      } else if (unit === 'rub') {
        const n = Math.max(1, Math.round(amt));
        const cut = [...RB].filter(k => k > a && k <= b),
          m = cut.length;
        const pp = [...new Set([a, ...cut.filter((_, i) => (rv ? (m - i) % n === 0 : (i + 1) % n === 0)), b + 1])].sort(
          (x, y) => x - y
        );
        const F = [];
        for (let i = 0; i + 1 < pp.length; i++) F.push([pp[i], pp[i + 1] - 1]);
        fin(F);
      } else {
        if (amt >= 1 && Math.abs(amt - Math.round(amt)) < 1e-9) {
          const U = unitsOf(a, b),
            n = Math.round(amt),
            L = U.length;
          if (rv) {
            const P = [a];
            for (let i = 1; i < L; i++) if ((L - i) % n === 0) P.push(U[i]);
            P.push(b + 1);
            const F = [];
            for (let i = 0; i + 1 < P.length; i++) F.push([P[i], P[i + 1] - 1]);
            if (F.length > 1 && pages(F[0][0], F[0][1]) < n / 2) {
              F[1][0] = F[0][0];
              F.shift();
            }
            fin(F);
          } else {
            const P = [];
            for (let i = 0; i < L; i += n) P.push(U[i]);
            P.push(b + 1);
            for (let i = 0; i + 1 < P.length; i++) {
              if (i === P.length - 2 && P.length > 2 && pages(P[i], b) < n / 2) {
                R[R.length - 1][1] = b;
                break;
              }
              R.push([P[i], P[i + 1] - 1]);
            }
          }
        } else fin(cutLen(a, b, Math.max(1, Math.round(pages(a, b) / amt))));
      }
      out.push(...R);
    }
    return out;
  }
  /* ---------- مقادير الدروس بعدّاد: حدّ الدرس، وأثره على ما بعده، والحدود الطبيعية القريبة ---------- */
  /** نهاية الدرس عند k: ٠ آخر سورة، ١ آخر ربع، ٢ آخر صفحة، ٣ داخل الصفحة */
  /* ---------- الحفظ درسًا درسًا: مقدار كل درس يعطيه المنادي، ويقف الدرس عند آخر سورة أو ربع إن قرب ----------
     الوحدة: page صفحات، line أسطر (من تخطيط مصحف المدينة)، ayah آيات، surah سور، rub أرباع.
     o: {unit, reverse, nat (نهايات طبيعية)، sur، rub، W (أكثر ما يزيد الدرس أو ينقص بالصفحات)، fall: page|ayah}.
     next(want) يعطي الدرس التالي [a, b] بترتيب المصحف، أو null إذا انتهى المقرر. الدرس لا يتجاوز كتلته */
  function walker(blocks, o = {}) {
    const dsc = !!o.desc,
      rv = !dsc && !!o.reverse,
      B = (dsc ? descPieces(blocks) : rv ? blocks.slice().reverse() : blocks).map(x => x.slice()),
      unit = dsc && o.unit === 'rub' ? 'page' : o.unit || 'page',
      nat = o.nat !== false,
      pref = nat ? { sur: o.sur !== false, rub: o.rub !== false } : {};
    let bi = 0,
      cur = B.length ? (rv ? B[0][1] : B[0][0]) : 0;
    /* آخر موضع يحتاجه الدرس: بعده بأكثر من ضعف المقدار وصفحتين لا يُنظر فيه */
    const limF = (s, b, P) => {
      let lo = s,
        hi = b;
      const t = LP[s] + P * 15;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (LP[m + 1] >= t) hi = m;
        else lo = m + 1;
      }
      return lo;
    };
    const limB = (a, e, P) => {
      let lo = a,
        hi = e;
      const t = LP[e + 1] - P * 15;
      while (lo < hi) {
        const m = (lo + hi + 1) >> 1;
        if (LP[m] <= t) lo = m;
        else hi = m - 1;
      }
      return lo;
    };
    function count(s, lim, n, R, of, back) {
      let k = s;
      for (let c = 0; c < n; c++) {
        const r = R(of(k));
        k = back ? r[0] - 1 : r[1] + 1;
        if (back ? k < lim : k > lim) break;
      }
      return back ? [Math.max(lim, k + 1), s] : [s, Math.min(lim, k - 1)];
    }
    function fwd(s, b, want) {
      if (unit === 'surah') return count(s, b, Math.max(1, Math.round(want)), surahR, surahOf, false);
      if (unit === 'rub') return count(s, b, Math.max(1, Math.round(want)), rubR, rubOf, false);
      if (unit === 'ayah') {
        const n = Math.max(1, Math.round(want));
        let e = Math.min(b, s + n - 1);
        if (nat && pref.sur) {
          const se = Math.min(b, surahR(surahOf(s))[1]);
          if (e > se || se - e < n / 2) e = se;
        }
        if (b - e < n / 2) e = b;
        return [s, e];
      }
      const P = unit === 'line' ? want / 15 : want;
      if (pages(s, b) - P < P / 2 + 1e-9) return [s, b];
      const ay = o.fall === 'ayah' || unit === 'line' || Math.abs(P - Math.round(P)) > 1e-9 || P < 1,
        lim = limF(s, b, P * 2 + 2),
        C = cands(s, lim, pref, ay),
        X = C.X,
        W = nat ? Math.min(+o.W >= 0 ? +o.W : 0.5, P / 2) : 0;
      let best = -1,
        bv = Infinity;
      for (let j = 1; j < X.length; j++) {
        if (X[j] === lim + 1 && lim < b) break;
        const d = pages(s, X[j] - 1) - P,
          v = (Math.abs(d) <= W + 1e-9 ? C.ty[j] * 1e3 : 1e6) + d * d;
        if (v < bv) {
          bv = v;
          best = j;
        }
      }
      const c = best > 0 ? X[best] : b + 1;
      return c <= b && pages(c, b) < P / 2 ? [s, b] : [s, c - 1];
    }
    function back(a, e, want) {
      if (unit === 'surah') return count(e, a, Math.max(1, Math.round(want)), surahR, surahOf, true);
      if (unit === 'rub') return count(e, a, Math.max(1, Math.round(want)), rubR, rubOf, true);
      if (unit === 'ayah') {
        const n = Math.max(1, Math.round(want));
        let s = Math.max(a, e - n + 1);
        if (nat && pref.sur) {
          const ss = Math.max(a, surahR(surahOf(e))[0]);
          if (s < ss || s - ss < n / 2) s = ss;
        }
        if (s - a < n / 2) s = a;
        return [s, e];
      }
      const P = unit === 'line' ? want / 15 : want;
      if (pages(a, e) - P < P / 2 + 1e-9) return [a, e];
      const ay = o.fall === 'ayah' || unit === 'line' || Math.abs(P - Math.round(P)) > 1e-9 || P < 1,
        lim = limB(a, e, P * 2 + 2),
        C = cands(lim, e, pref, ay),
        X = C.X,
        W = nat ? Math.min(+o.W >= 0 ? +o.W : 0.5, P / 2) : 0;
      let best = -1,
        bv = Infinity;
      for (let j = X.length - 2; j >= 0; j--) {
        if (j === 0 && lim > a) break;
        const d = pages(X[j], e) - P,
          v = (Math.abs(d) <= W + 1e-9 ? C.ty[j] * 1e3 : 1e6) + d * d;
        if (v < bv) {
          bv = v;
          best = j;
        }
      }
      const c = best >= 0 ? X[best] : a;
      return c > a && pages(a, c - 1) < P / 2 ? [a, e] : [c, e];
    }
    /* التنازلي: القطعة الكاملة التي لم يُؤخذ منها شيء تُضم إليها القطع الكاملة التي بعدها ما دام ذلك يقرّب الدرس من مقداره.
       وما يبقى من المتصلة أقل من نصف المقدار يدخل في هذا الدرس. والقطعة الكبيرة تُقطع من أولها كما في العادي */
    function nextD(want) {
      if (o.unit === 'rub') want *= 2.5;
      while (bi < B.length && cur > B[bi][1]) {
        bi++;
        if (bi < B.length) cur = B[bi][0];
      }
      if (bi >= B.length) return null;
      const [a, b] = B[bi];
      if (cur === a) {
        const whole = unit === 'surah' || unit === 'ayah',
          W = whole ? Math.max(1, Math.round(want)) : unit === 'line' ? want / 15 : want,
          sz = (i, j) =>
            unit === 'surah' ? j - i + 1 : unit === 'ayah' ? B[i][1] - B[j][0] + 1 : pages(B[j][0], B[i][1]);
        let u = bi;
        if (unit === 'surah') while (u - bi + 1 < W && dLink(B, u)) u++;
        else {
          while (dLink(B, u) && Math.abs(sz(bi, u + 1) - W) < Math.abs(sz(bi, u) - W) - 1e-9) u++;
          let v = u;
          while (dLink(B, v)) v++;
          if (v > u && sz(u + 1, v) < W / 2 + 1e-9) u = v;
        }
        if (u > bi) {
          const L = [B[u][0], B[bi][1]];
          bi = u;
          cur = B[u][1] + 1;
          return L;
        }
      }
      const L = fwd(cur, b, want);
      cur = L[1] + 1;
      return L;
    }
    return {
      next(want) {
        if (dsc) return nextD(want);
        while (bi < B.length && (rv ? cur < B[bi][0] : cur > B[bi][1])) {
          bi++;
          if (bi < B.length) cur = rv ? B[bi][1] : B[bi][0];
        }
        if (bi >= B.length) return null;
        const [a, b] = B[bi],
          L = rv ? back(a, cur, want) : fwd(cur, b, want);
        cur = rv ? L[0] - 1 : L[1] + 1;
        return L;
      }
    };
  }
  /** الحفظ بالصفحات أو الأسطر بمقادير tOf(i) لكل درس بترتيب الطالب (بالصفحات): عدد دروس كل كتلة يُعرف من مقاديرها،
      ثم تُقطع الكتلة كلها مرة واحدة كما في التقسيم بالتساوي، فتبدأ الدروس بأوائل السور والأرباع إن قربت (o.nat).
      الدرس الأخير لا يقل عن نصف مقداره: ما يبقى أقل من ذلك يتوزع على دروس الكتلة. يعيد الدروس بترتيب الطالب */
  function byTargets(blocks, tOf, o = {}) {
    const rv = !!o.reverse,
      nat = o.nat !== false,
      out = [];
    if (o.desc) {
      /* التنازلي: درسًا درسًا بالمقدار، فالقطع الصغيرة تُضم والكبيرة تُقطع */
      const w = walker(blocks, { unit: 'page', desc: true, nat, sur: o.sur, rub: o.rub, W: o.W, fall: o.fall });
      for (let j = 0, L; out.length < 400 && (L = w.next(tOf(j))); j++) out.push(L);
      return out;
    }
    let i = 0;
    for (const [a, b] of rv ? blocks.slice().reverse() : blocks) {
      const T = pages(a, b),
        t = [];
      let sum = 0;
      for (let x = tOf(i); t.length < 400 && (!t.length || T - sum > x / 2 + 1e-9); x = tOf(i + t.length)) {
        t.push(Math.max(0.02, x));
        sum += Math.max(0.02, x);
      }
      /* مجموع المقادير = الكتلة: الفرق الصغير يتوزع على الدروس بنسبها، فلا يبعد درس عن مقداره لأجل الأخير */
      const k = T / sum,
        tm = (rv ? t.slice().reverse() : t).map(x => x * k),
        W = nat ? Math.min(+o.W >= 0 ? +o.W : 0.5, Math.min(...tm) / 2) : 0,
        /* مقدار فيه كسر صفحة (نصفها، أو أسطر): الدرس ينتهي بآية لا بآخر صفحة */
        fall = o.fall === 'ayah' || t.some(x => Math.abs(x - Math.round(x)) > 1e-6) ? 'ayah' : o.fall,
        R =
          cutAmounts(
            a,
            b,
            tm,
            tm.map(() => false),
            nat ? { sur: o.sur !== false, rub: o.rub !== false, W, fall } : { W: 0, fall }
          ) || null;
      if (R && R.length === t.length) out.push(...(rv ? R.reverse() : R));
      else {
        const w = walker([[a, b]], { unit: 'page', reverse: rv, nat, sur: o.sur, rub: o.rub, W: o.W, fall });
        for (let j = 0, L; (L = w.next(t[Math.min(j, t.length - 1)])); j++) out.push(L);
      }
      i += t.length;
    }
    return out;
  }
  /** الوحدة التي فيها الآية k: [أولها، آخرها] */
  const unitR = (u, k) =>
    u === 'hizb'
      ? hizbR(hizbOf(k))
      : u === 'juz'
        ? juzR(juzOf(k))
        : u === 'rub'
          ? rubR(rubOf(k))
          : u === 'page'
            ? pageR(pageOf(k))
            : surahR(surahOf(k));
  const RUBN = ['الربع الأول', 'الربع الثاني', 'الربع الثالث', 'الربع الرابع'];
  function unitName(u, k) {
    if (u === 'hizb') return 'الحزب ' + QAR(hizbOf(k));
    if (u === 'juz') return 'الجزء ' + QAR(juzOf(k));
    if (u === 'page') return 'الصفحة ' + QAR(pageOf(k));
    if (u === 'rub') {
      const r = rubOf(k);
      return RUBN[(r - 1) % 4] + ' من الحزب ' + QAR(Math.ceil(r / 4));
    }
    return 'سورة ' + sname(surahOf(k));
  }
  const endKind = k =>
    k >= N - 1 || SS[bs(SS, k + 1)] === k + 1 ? 0 : RB[bs(RB, k + 1)] === k + 1 ? 1 : isPE(k) ? 2 : 3;
  /** رتبة الحدّ: side right نهاية الدرس عند k، وleft بدايته عند k (٠ سورة، ١ ربع، ٢ صفحة، ٣ آية) */
  const edgeRank = (k, side) => (side === 'right' ? endKind(k) : 2 - startKind(k));
  /** موضع الحدّ ليصير الدرس s صفحة تقريبًا: side right نهايته (وبدايته a)، وleft بدايته (ونهايته b)، في حدود [lo, hi].
      إن قرب منه آخر سورة أو آخر ربع أو آخر صفحة (أقل من tol صفحة) قُدِّم بهذا الترتيب */
  function edgeAt(a, b, side, s, lo, hi, tol = 0.1) {
    const R = side === 'right',
      size = k => (R ? pages(a, k) : pages(k, b));
    let L = lo,
      H = hi;
    while (L < H) {
      const m = R ? (L + H + 1) >> 1 : (L + H) >> 1;
      if (R ? size(m) <= s : size(m) > s) {
        if (R) L = m;
        else L = m + 1;
      } else if (R) H = m - 1;
      else H = m;
    }
    /* أقرب آية، ثم أفضل حدّ طبيعي حولها */
    let best = L;
    for (const k of [L - 1, L + 1])
      if (k >= lo && k <= hi && Math.abs(size(k) - s) < Math.abs(size(best) - s)) best = k;
    let bk = best,
      br = edgeRank(best, side),
      bd = Math.abs(size(best) - s);
    for (const d of [1, -1])
      for (let k = best; k >= lo && k <= hi && Math.abs(size(k) - s) <= tol + 1e-9; k += d) {
        const r = edgeRank(k, side),
          x = Math.abs(size(k) - s);
        if (r < br || (r === br && x < bd)) {
          bk = k;
          br = r;
          bd = x;
        }
      }
    return bk;
  }
  /** يعيد تقسيم [a, b] على دروس بعدد old ([a, b] بترتيب المصحف): المثبتة (pins) بمقاديرها، والباقي بالتساوي،
      وتبدأ الدروس بأوائل السور والأرباع إن قربت (o.sur وo.rub) في حدود o.W صفحة. إن ضاق المكان صغُرت كلها بنسبة واحدة */
  function recut(a, b, old, pins, o = {}) {
    const n = old.length;
    if (!n) return [];
    if (b - a + 1 < n) return null;
    const S = pages(a, b),
      sz = old.map(([x, y]) => pages(x, y)),
      P = sz.reduce((t, v, j) => t + (pins[j] ? v : 0), 0),
      u = old.filter((_, j) => !pins[j]).length;
    let t,
      tight = 0.15;
    if (u && (S - P) / u >= 0.25) t = sz.map((v, j) => (pins[j] ? v : (S - P) / u));
    else {
      const f = S / sz.reduce((x, y) => x + y, 0);
      t = sz.map(v => v * f);
      tight = 0.3;
    }
    const W = o.W != null && +o.W >= 0 ? +o.W : 0.75,
      C = cands(a, b, { sur: o.sur !== false, rub: o.rub !== false }, true);
    for (const w of [1, 2, 4]) {
      const R = cutDP(
        a,
        C,
        t,
        t.map((x, j) => x - (pins[j] ? tight : W) * w),
        t.map((x, j) => x + (pins[j] ? tight : W) * w),
        1e5
      );
      if (R) return R;
    }
    return cutDP(a, cands(a, b, {}, true), t, null, null, 0) || cutLen(a, b, n);
  }
  /** يحرّك حدّ الدرس m من دروس متصلة M ([a, b] بترتيب المصحف) إلى e: side right نهايته، وleft بدايته.
      rule: none الدرس وحده، next الدرس المجاور في تلك الجهة، after كل الدروس في تلك الجهة (والمثبتة pins بمقاديرها).
      يعيد {M} أو {error: empty (لا يبقى من الدرس آية)، next (لا يبقى من المجاور آية)، after (لا تتسع الدروس بعده)} */
  function shift(M, m, side, e, o = {}) {
    const R = M.map(x => x.slice()),
      n = R.length,
      pins = o.pins || [],
      right = side === 'right',
      rule = (right ? m === n - 1 : m === 0) ? 'none' : o.rule || 'next';
    if (right ? e < R[m][0] : e > R[m][1]) return { error: 'empty' };
    R[m][right ? 1 : 0] = e;
    if (rule === 'none') return { M: R };
    if (rule === 'next') {
      const j = right ? m + 1 : m - 1;
      if (right ? e + 1 > R[j][1] : e - 1 < R[j][0]) return { error: 'next' };
      R[j][right ? 0 : 1] = right ? e + 1 : e - 1;
      return { M: R };
    }
    const from = right ? m + 1 : 0,
      to = right ? n : m,
      sub = right
        ? recut(e + 1, R[n - 1][1], R.slice(from, to), pins.slice(from, to), o)
        : recut(R[0][0], e - 1, R.slice(from, to), pins.slice(from, to), o);
    if (!sub) return { error: 'after' };
    sub.forEach((x, j) => (R[from + j] = x));
    return { M: R };
  }
  /** أقرب حدود طبيعية لحدّ الدرس [a, b] (side right نهايته، وleft بدايته) في حدود [lo, hi]:
      grow يكبر به الدرس وshrink يصغر، كل منهما {e, d, kind: surah أو rub, s} أو null.
      آخر سورة (أو أولها) على بعد R صفحة على الأكثر، وإلا آخر ربع (أو أوله) على بعد 0.6R */
  function nearEnds(a, b, side, lo, hi, R) {
    const right = side === 'right',
      cur = right ? b : a,
      out = { grow: null, shrink: null },
      surE = s => (s < 114 ? SS[s] - 1 : N - 1);
    const take = (e, kind, lim) => {
      if (e < lo || e > hi || e === cur) return null;
      if (right ? e < a : e > b) return null;
      const d = right
        ? e > cur
          ? pages(cur + 1, e)
          : pages(e + 1, cur)
        : e < cur
          ? pages(e, cur - 1)
          : pages(cur, e - 1);
      return d <= lim + 1e-9 ? { e, d, kind, s: surahOf(e) } : null;
    };
    const first = (gen, kind, lim) => {
      for (const e of gen) {
        if (e < lo || e > hi) return null;
        const x = take(e, kind, lim);
        if (x) return x;
        if (Math.abs(pages(Math.min(e, cur), Math.max(e, cur))) > lim + 1) return null;
      }
      return null;
    };
    /* المواضع الطبيعية من الحدّ إلى الخارج (يكبر الدرس) وإلى الداخل (يصغر) */
    const up = function* (arr, f) {
      for (let i = bs(arr, cur); i < arr.length; i++) {
        const e = f(i);
        if (e > cur) yield e;
      }
    };
    const down = function* (arr, f) {
      for (let i = bs(arr, cur); i >= 0; i--) {
        const e = f(i);
        if (e < cur) yield e;
      }
    };
    const surR = i => surE(i + 1),
      rubR = i => (i + 1 < RB.length ? RB[i + 1] - 1 : N - 1),
      surL = i => SS[i],
      rubL = i => RB[i];
    const pick = (g1, g2) => first(g1, 'surah', R) || first(g2, 'rub', 0.6 * R);
    if (right) {
      out.grow = pick(up(SS, surR), up(RB, rubR));
      out.shrink = pick(down(SS, surR), down(RB, rubR));
    } else {
      out.grow = pick(down(SS, surL), down(RB, rubL));
      out.shrink = pick(up(SS, surL), up(RB, rubL));
    }
    return out;
  }
  /** اقتراحات للدروس المتصلة M ([a, b] بترتيب المصحف): حدّ بين درسين لو انتقل قليلًا بدأ الدرس الذي بعده بأول سورة،
      أو بأول ربع إن لم تقرب سورة. يعيد [{m, k, e, d, kind, s, why}] بالأهم أولًا: m الأول من الدرسين، وk بداية الثاني الآن،
      وe نهاية الأول بعد الاقتراح، وd ما يزيده الأول (بالسالب ما ينقصه)، وwhy: tail بقية قصيرة من سورة، head أول قليل منها،
      inside داخل السورة، page أول صفحة، rub أول ربع */
  function advice(M, pins = []) {
    const n = M.length,
      out = [];
    if (n < 2) return out;
    const avg = M.reduce((t, [x, y]) => t + pages(x, y), 0) / n,
      R = Math.min(2, Math.max(0.5, 0.3 * avg)),
      W0 = { tail: 4, head: 3.5, inside: 3, page: 2, rub: 1 };
    for (let m = 0; m < n - 1; m++) {
      if (pins[m] && pins[m + 1]) continue;
      const k = M[m + 1][0],
        sk = startKind(k);
      if (sk === 2) continue;
      const s = surahOf(k),
        s0 = SS[s - 1],
        s1 = s < 114 ? SS[s] - 1 : N - 1,
        tail = pages(k, s1),
        head = pages(s0, k - 1),
        why = tail < 1 ? 'tail' : head < 0.5 ? 'head' : sk === 1 ? 'rub' : sk === 0 ? 'page' : 'inside';
      const opts = [];
      if (s0 - 1 >= M[m][0]) opts.push({ e: s0 - 1, d: -head, kind: 'surah', s });
      if (s1 + 1 <= M[m + 1][1]) opts.push({ e: s1, d: tail, kind: 'surah', s: s + 1 });
      let fix = opts.filter(x => Math.abs(x.d) <= R).sort((x, y) => Math.abs(x.d) - Math.abs(y.d))[0];
      if (!fix && sk < 1) {
        const q = bs(RB, k),
          qs = [];
        if (RB[q] < k && RB[q] - 1 >= M[m][0])
          qs.push({ e: RB[q] - 1, d: -pages(RB[q], k - 1), kind: 'rub', s: surahOf(RB[q]) });
        if (q + 1 < RB.length && RB[q + 1] <= M[m + 1][1])
          qs.push({ e: RB[q + 1] - 1, d: pages(k, RB[q + 1] - 1), kind: 'rub', s: surahOf(RB[q + 1]) });
        fix = qs.filter(x => Math.abs(x.d) <= 0.6 * R).sort((x, y) => Math.abs(x.d) - Math.abs(y.d))[0];
      }
      if (fix) out.push({ m, k, why, ...fix, score: W0[why] - Math.abs(fix.d) / R });
    }
    return out.sort((x, y) => y.score - x.score);
  }
  /* ---------- الفحص: أخطاء المواضع والفجوات والتداخل ---------- */
  function validate(rows, o = {}) {
    const out = [];
    let prev = null;
    rows.forEach((r, i) => {
      /* المراجعة والاختبار يعيدان ما حُفظ قبلهما، فلا يُفحصان بترتيب الدروس */
      if (r.head || r.k) return;
      const n = QAR(i + 1);
      if (r.a == null || r.b == null) {
        if (o.needPos) out.push('الصف ' + n + ': لم يُحدَّد من أين وإلى أين.');
        return;
      }
      if (r.b < r.a) out.push('الصف ' + n + ': النهاية قبل البداية.');
      if (o.blocks && !o.blocks.some(([a, b]) => r.a >= a && r.b <= b)) out.push('الصف ' + n + ': خارج المقرر.');
      /* الدرس المُعاد (نفس مدى الذي قبله) ليس تداخلًا: أعاده الطالب بعد تعثّره */
      if (o.seq && prev && !o.desc && !(r.a === prev.a && r.b === prev.b)) {
        if (r.a > prev.b + 1 && !(o.blocks && o.blocks.some(([a]) => a === r.a)))
          out.push('بين الصف ' + QAR(i) + ' والصف ' + n + ' آيات لم تدخل في أي درس.');
        if (r.a <= prev.b) out.push('الصف ' + n + ' يتداخل مع الذي قبله.');
      }
      prev = r;
    });
    if (o.seq && o.desc) out.push(...validateDesc(rows, o));
    return out;
  }
  /** التنازلي: الدروس تغطي المقرر دون فجوة ولا تداخل، وتتتابع من أعلى سورة إلى أدناها وآيات كل سورة بترتيبها */
  function validateDesc(rows, o) {
    const L = [];
    rows.forEach((r, i) => {
      if (r.head || r.k || r.a == null || r.b == null || r.b < r.a) return;
      const q = L[L.length - 1];
      if (q && q.a === r.a && q.b === r.b) return; /* درس مُعاد بعد تعثّر الطالب */
      L.push({ a: r.a, b: r.b, n: QAR(i + 1) });
    });
    const out = [],
      S = L.slice().sort((x, y) => x.a - y.a);
    S.forEach((r, i) => {
      const q = S[i - 1];
      if (!q) return;
      if (r.a <= q.b) out.push('الصف ' + r.n + ' يتداخل مع الصف ' + q.n + '.');
      else if (r.a > q.b + 1 && !(o.blocks && o.blocks.some(([a]) => a === r.a)))
        out.push('بين الصف ' + q.n + ' والصف ' + r.n + ' آيات لم تدخل في أي درس.');
    });
    for (let i = 1; i < L.length; i++) {
      const x = L[i - 1],
        y = L[i];
      if (!((surahOf(y.a) === surahOf(x.b) && y.a > x.b) || surahOf(y.b) < surahOf(x.a)))
        out.push('الصف ' + y.n + ' ليس بعد الصف ' + x.n + ' بترتيب السور من آخر المقرر.');
    }
    return out;
  }
  return {
    init,
    ready,
    PG,
    RB,
    HZ,
    JZ,
    get N() {
      return N;
    },
    pageOf,
    hizbOf,
    juzOf,
    rubOf,
    surahOf,
    hizbR,
    juzR,
    surahR,
    pageR,
    rubR,
    lines,
    pages,
    tpages,
    where,
    locTxt,
    isPS,
    isPE,
    sname,
    sa,
    cntAyah,
    rangeTxt,
    amountTxt,
    pos,
    range,
    rangeBack,
    descPieces,
    pieceStart,
    portion,
    ordinal,
    levelTitle,
    maddBounds,
    maddPattern,
    growOn,
    checkRules,
    rulesTxt,
    GROW,
    madd,
    segName,
    split,
    amounts,
    startKind,
    endKind,
    edgeAt,
    recut,
    shift,
    nearEnds,
    advice,
    unitsOf,
    byAmount,
    walker,
    byTargets,
    unitR,
    unitName,
    cutLen,
    validate,
    D
  };
})();
if (typeof module !== 'undefined') module.exports = { PlanCore };
