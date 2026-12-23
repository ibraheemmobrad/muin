/* مُعين المعلّم — محرّك الخطط: المواضع والمقادير والمولّدات (لا يعتمد على الواجهة)
   ترقيم صفحات مصحف المدينة المعتاد (٦٠٤ صفحات) وبدايات أرباع الأحزاب من مكتبة quran-meta (رخصة MIT).
   كل عدد هو الفرق عن الذي قبله بالأساس ٣٦، والقيمة ترتيب الآية في المصحف كله بدءًا من الصفر.
   مواضع الآيات بالأسطر (LSTR) من تخطيط مصحف المدينة طبعة ١٤٠٥هـ (١٥ سطرًا في الصفحة) لمجمع الملك فهد،
   بعُشر السطر: الصحيح أن الآية تبدأ من أول سطر، والكسر أنها تبدأ داخله. يولّده tools/build-lines.py. */

/** مدى آيات: [أول آية، آخر آية] بترتيبها في المصحف كله من الصفر */
export type Rng = [number, number];
/** كيف تُكتب المواضع: الأرقام، والرقم بعد اسم السورة */
export interface PosStyle {
  digits?: string;
  pos?: string;
}

const PSTR =
    '0 7 5 b 8 5 8 b 9 4 8 7 7 5 5 8 4 7 7 7 8 7 4 8 a 6 7 5 5 4 6 6 8 5 4 5 6 3 4 8 3 4 4 3 5 5 5 7 1 4 9 6 7 7 8 8 7 9 9 7 6 8 9 8 7 6 b 8 8 5 4 8 8 7 6 8 6 6 5 3 5 4 3 7 4 7 7 8 6 9 5 7 5 3 7 4 8 8 6 7 6 7 7 8 8 5 3 3 4 4 4 6 8 5 5 4 5 7 7 6 6 6 7 6 8 5 5 7 8 a 9 8 9 8 7 9 5 8 9 4 7 9 8 6 7 6 5 4 5 6 8 b b 8 7 6 8 6 a 6 8 6 8 9 g a 7 6 6 6 4 4 7 8 9 8 b 8 8 9 8 7 5 7 9 8 6 6 7 7 6 5 5 4 7 7 7 7 4 7 7 7 6 7 5 6 5 7 6 8 6 5 8 9 b 8 9 8 a 9 9 8 7 7 9 9 8 8 9 9 a 7 9 b 9 a a 8 8 7 6 9 b 6 9 8 9 8 8 5 8 5 a 6 8 6 5 8 6 9 9 a f g k j k f 8 c 8 8 c a 8 7 8 6 9 8 8 a 7 a a b b 9 8 9 b a 8 b b 5 7 7 b 8 8 d 9 e d b e d d d c j f p e d c b b f c a a e b 9 d f 9 9 b b 5 a 8 7 8 8 9 9 8 6 h a f h f f f e a a 7 4 5 7 a 5 3 5 9 9 c b c c a j k l n s p n o n l d 9 d 9 b 8 d c a 8 8 7 7 8 7 9 b 7 7 a 8 9 7 8 7 7 b b a 9 8 9 9 a b 8 9 6 b 9 a 6 9 7 8 5 8 7 4 8 b 7 7 8 9 8 9 9 8 7 c 8 6 d f d e g d o r p q o r t g a g j m a 5 b a 9 7 9 b 7 8 9 9 8 7 9 9 8 b 8 b 9 9 9 8 8 a 5 7 9 d 7 c c b e d d g i l k d 9 a a 9 6 8 7 b 8 a 9 9 6 8 5 5 7 7 f k g o l n h i q i o l m m o r r y q n 8 7 6 5 6 5 a 4 6 7 8 5 6 7 9 8 7 7 9 9 5 7 7 5 c e j r i q s t f i d f j i u s q k p v u p v 16 t p s r m w u n r t q r c i l h e e',
  RSTR =
    '0 w i g f h e i i g j c e g e a a a 9 b i i j n i k k k i f f b c c m g e c e l d f e b f e a g f f c o n n f l g g e a f u g i n t p e f i i l j k f i f c e f i i b i f r i j p i h k n o m n n o o f e g i i p 1d 1e t l o f l i m r k t t f j o o x 11 14 1i s s p s m w u i j m j z 13 18 k e i c k w p 1f 1n 1y 1b q t q n h m p d p k o u n s n k h d k 9 n e m n q w w 19 1p 1q 1m v 18 o l n k k p s g m k e o q x 1d 1i q k o n n c d v 1d 1h 1f 19 1b 26 22 11 e d j k l e q c c u 1g 1y 1i 1b 1l 1m 1r 2e 1z 1j 1s 23 1v 1s';
/* مواضع بدايات الآيات بعُشر السطر من أول المصحف (٦٢٣٧ موضعًا، آخرها ٩٠٤٦ سطرًا).
   وسور اسمها في آخر سطر من الصفحة السابقة (تُحسب الصفحة كما هي مطبوعة: ١٥ سطرًا). */
const LSTR =
    '0 k a 5 5 8 7 p m a d f k d f c d e d 8 k h 9 g j 6 m p f p m g 14 1a o j l v i c o g j k a h d g j b a e b 9 d h n e e 9 a v g a n p l y 1y t i f e c l l k e p b f 10 m r a d s p h g 15 k 1u g 10 c u v w h 14 k b s m g d d r 2e f j u g i m z k m h z v e f d t d r h e g k s s g j m j 9 j w e g y l b h z g m 1f 14 11 i 8 k j 12 p 9 d d i a c p n e g a 9 1d v f p h d m j h p y i f 1t 15 c k c f j z 1m n 23 n y i s 6 e o e 1s z 13 g w i a t i g g f l g j i n 1g w p q 1w m y u 1c w l j f d 8 15 1a r 1e z 1t v 1h r 13 c j z b b w a k 1n 1f 14 1y n 17 e 1j l 1c q w 1a 20 14 q p d 1a 10 15 y j k i s z 18 p 1d b o d l g g 46 11 s x 1g l 6 c h b c 19 d d i h d z 10 v d g i t v r g k g h p m t l q f c c 8 g r y f o h m h a n m a k a 1e p a p d 9 10 g g 9 e 7 u d 7 x j k f g g b d k t a 12 9 v x v g 14 a k z f n d a c g q f q c c b p d k g k c 13 i g m b c b y e 12 g p c k r x u q e f c f j h b c g g 8 9 h k s l f 9 b t 9 g d u r m l c k 9 q 1k 13 24 n 10 f 7 u k j f 9 u k b z j e l c i k g e m e i z v p c x g t z p n b f q c o e 1e 8 9 m z q 10 h q e g 15 m j j h 21 2t t k v k o w 17 p h m 2e 1g 27 j g b s h i w s 1k p 18 p m f g d h 1f g a 16 v i d a q a 9 l b n p m t x j m l v o q 8 6 o 9 d g l r w m 19 y h e r e z o m e f n w 14 14 24 m 1g 11 8 t g a s m 28 s o i 8 f n m e d e 15 t n j e b y a a r m k k d 1c z t e w a e g 13 y j 7 i x 14 m e l d p f e d t b m 15 k p 8 u 8 f g h v z h j h d d b p 1m p y d k 1e 17 1l 1y v 1d 28 m x f c v 1u 15 10 10 t 1d 10 r o h k q i f i q g g b u 1d 16 e j q e h e l 2c z k 1g 17 s i 1o x b m s j y f a m c h r f f g 1c h q p x o p m 12 r d x h s m g o l 13 m g h b i d 1h i l g q n 1a n t a c k p b k o l 1h v l f 25 h n i n h 13 r b n a 12 e e b c x f d c i d s a o a b g 8 w g d d a a u b f d 9 j p f h n t c h l j g d d i l a n g h b q i t j v a k n h u q i d h 9 r 9 6 p f 1e 15 c w g e e i i h q r d h u a c e g j j 14 p 1f y h g i g 1b i i i c h d c e q m g o r h s d j c a u g o r k x x c b 12 a z b d p a n 19 y w v p 16 k u 1c 10 10 g 14 9 y 1f 14 m l c g 13 x i g g a 8 q n m e e b b b 7 d e d k d c 6 4 8 g d h o 7 u d d 8 m w l k l g r p c j e 11 14 h q c k z o b k d g h m r c 12 11 a j y k k 9 c c g i e h c 8 x k w i 13 x u b j 9 j f e g b d 1f 10 n m 10 d 9 e k f l m b b d n s d j a i b 6 8 9 8 9 5 d 6 b g c 7 6 5 6 3 k b 6 f q k s f o d k q c f 14 o a d q v 1a i q 14 i q m 17 d j g i 15 11 1q 15 a 1n v n 11 k l a m n 15 d k q h 8 h 11 d c u h 8 c 6 b n a x r x e 7 9 e j r a e d a c f 8 o c j d 16 k a e e d s 9 f i r s g 9 e n p 8 q d b b d p i q f d m j j l f q j r q i m c 13 18 q o h g m 14 m j b k i m a d d f 9 12 c f l a w s l b c o e 1f g m n k g z o z k v l g c i n t i d q n r p i d 9 r 19 w o c y z y z i i 16 o 1c 11 x m 1m k u g k j m n k l n h s e r k e d g o v w g k l j j x m 1c 11 z u h 1b g b h f r r s a s i i l d m e m t q o 12 p i i k v z r i i h l e v p s g 1e y o n h i y w b 1l m s k l h j o m r h q t y r h h 9 k i o s m c 12 k h x n j l 15 s 1d b j s l c h t d b g o e k g k d f c d b j g e 8 j c b e d m f 7 h b k l 11 b 6 i d s j s a h y g l m h a c i 7 a g a n b c 6 n w e v 8 h p n d a 9 m h g f i d o b e p o b u 8 n 7 m h 11 q d h d r k g f h 15 s d q c 7 k g 9 b u j n a u g 9 i e g e k b q c l n m f k i l j i e m i h 7 h k f c g r j n k f l c b h i d d f c 5 e d t a 8 v g a w m c o y m b k j q m 9 9 c c c a q d g 7 a a f j k l b d i i 8 t c b h i a 5 j q 8 j h h s 9 f f i a a g c j 5 m k k d 13 c q m o l a e e j w l i b a u s s d x o n t a c r f d 9 n u b e f a k 9 b h 9 8 i j i u n s w j h 8 c e 7 d z q i d 12 k d k g g e l o c q c f h f 8 j a a f 19 r f 9 a e 9 g h x m t z s p w u p g g 9 g u e o n e 16 15 u d 8 d n g 8 m g h e b t 1b f z d o q j l a e i i k 14 g m n t 11 g d 17 15 v k m e 8 9 l p f 6 10 1i m h g f m d 6 f k v c j f g u f f c a i c v l h c d 9 9 b f s 9 b 9 7 a 8 a 7 7 a 7 7 a a a 6 8 d 9 b f 8 a 6 9 7 d b 6 8 8 b 6 7 6 5 5 c 6 6 c 6 9 6 5 b 9 8 6 6 9 7 a 9 9 7 7 7 8 6 5 8 7 g b 6 7 5 6 6 6 5 b 6 4 5 7 7 6 8 7 5 7 i 5 9 g 6 6 6 6 4 7 6 9 8 7 7 v h b 9 d 9 h d c g m l h w e 7 8 b 7 b 9 e d b j q q k d m g g p c v z e k d a j 8 f g h 7 9 h f 8 d b b b 8 e 9 a g e o k i h e g g d n h o r f b t x l m j v y 9 b g b q c g u p o z k l g i l b c c k j m d g t j h b n h w d i o o 5 h k b a a d l p e h 9 18 g a f j g u c i a a t e 8 k g d i g d e 9 t d e c c c e c f 9 m i d f d 7 h d a b 6 l e j i b a 6 r c i f g d n k n r g i c q c g h f m m l b h b e i b h d g a e c b f d 9 k e b c e o e j d u h n g k i b f a a f 9 8 l h u i 4 8 h c c 7 c f 9 b d l l l 10 t 1b h 11 13 8 h a n g x w e u g c d c d g 7 h h 8 i 9 9 o g d f v u g g d f l n u l c g c c l 9 e a 6 7 a c g 7 a g 9 c p d j d a 11 c 8 3 l c c 3 e 6 3 c h c i 9 b c 7 c e 6 b f 9 c 5 f l m 8 5 h g a d h e f d a 7 7 9 c d 8 a c i 8 g a a k c a b 9 d 8 b a d 9 c c b 8 8 c c b d e b f f a a 8 6 c a 8 4 t e d b b 8 g e 8 b d a 8 9 9 h a o h b 8 a 6 9 8 b 7 7 6 a 6 5 c 5 7 a 5 7 d d e l 7 4 8 5 c 7 8 5 i 5 a 5 c b a 6 e 4 6 a b 5 5 5 3 5 2 5 2 4 3 4 3 4 5 6 5 m x 4 8 5 7 9 8 l a 4 8 6 a j a a 7 a f a 7 g 8 g c 9 c 6 5 f 9 s j d b b c h a 5 h h b 6 9 a u i d c g a 7 5 j 6 l u b c 9 7 a 7 b 9 5 6 f b a b b g i a d d 6 7 f i 7 k f 8 9 d g a l h f c m f u c k d g a f c c a c 8 c 6 a 8 b e e 8 8 c 6 l e a a h f l f b c c d n c 9 j e g g h o d e o c a 9 a c 6 9 7 f 9 b 9 7 a 9 b a c d a a 8 8 b b m k 9 f g i k e g i c k b a o d d t i c a g b d n f c 8 c c j k f 7 8 e f b 8 l m t c c 23 b b b g 9 q e c j l b q 12 k 7 5 e t b t m g q e w l a b n j u o c c 14 n a 5 g j p i d 8 b b s j o i h d n c i i j g e q e k 8 c h f 12 y a f b k 1o e 6 6 6 6 c 8 7 7 5 8 8 6 s 5 7 b d e b f 6 e p 9 6 11 e 8 6 6 d p 9 a 5 b c 5 6 d 7 6 k a 9 9 7 8 c c 9 a 5 7 7 7 6 6 a 8 c c 9 6 b 5 b 7 b m a 6 a c b b b 8 d 6 a d 9 7 a 7 f 7 6 n a 6 7 8 a 8 5 9 g c 9 d 8 9 a 8 6 f c 9 7 8 9 b b h i l o h k 9 j 9 c 9 a p e g f h e 9 8 l b z t g b b p n m i h 2l k 1f f 1d f k e q s k 8 y a p d h c 7 g j c j o 1a c e 1i n u 2p 19 x m v j o h e e j l d h b 9 b 9 f c k n l u l c a a 9 c c 7 e c d i a f c c j a 8 j d l b g f 6 d f b c 8 b g d e 6 d e j f c d h 8 e 5 e m a k a b d i e 8 o b 6 7 a a 9 9 7 5 8 5 6 a 6 9 7 6 9 a 6 b 8 6 a 5 6 8 9 a 6 7 6 7 7 a 9 6 7 6 7 c 5 7 b 9 4 5 4 n 6 a 9 6 5 4 4 5 4 6 4 9 6 f 4 6 4 8 6 5 6 7 6 4 7 6 5 7 4 6 5 6 9 9 6 6 6 4 4 5 5 5 5 7 5 4 5 6 5 5 4 3 6 7 6 5 6 4 4 a 4 8 6 6 5 4 8 5 a 7 5 7 6 4 6 3 5 a 6 7 5 5 6 4 3 8 9 5 4 a 6 4 7 4 4 a 6 4 6 6 5 5 7 6 a 9 8 6 c 6 4 7 4 4 b 6 a 8 6 5 5 4 4 7 7 6 6 5 3 5 a 7 6 a 7 6 a a 6 b 8 5 5 4 6 3 5 8 6 7 7 8 6 6 4 6 6 6 7 4 6 6 5 9 6 8 7 5 4 4 5 6 5 7 6 6 6 w i 4 c a c 7 g d 6 h 9 h 9 e g j b l t d d e d k g 9 8 c 8 8 6 c c g a g d b d x c d a t f h e c j a e e a c d i a 8 e u o n n k d d c c b 9 9 9 b 8 a d 6 9 8 b f h b e 8 g h i a f h g c m 5 c o h f p k j k c j k d 12 d 9 j s k a c v e u e w h v m k u a h k j j u f h d e n d o n n s d q 9 8 d g j d r m n g h a j g 8 9 e h 9 f k o h c k s t r m j i t g j i i h h l b e c b b h n b u a n h j b f w e e k 9 i h l z d m j v 9 k j q g a k d q l 10 r f c d q u o f g h k s g a f a 7 l 7 d g d m h g 9 j h c l 4 9 g a b a n 13 g 9 7 e 7 e f 8 c g c o i j q g 9 l y g r d e i 9 b f e k l p h f e b c k k t a j b b f n e l d l 9 c m 6 4 c 9 k h a 9 p g i f k v m h e d q m h g 9 g b l c o e j o v 12 b a i n h 9 b 7 h f c l j i i g c 9 e n e e h e c k j a b j p c 7 w z 13 k b n k 9 e p f d e j g 12 r g k j i i m g k h k h m y h 1o m 1d i e h 8 4 i 9 a 7 8 g q 22 12 n 26 b v g f i o o a c f 7 9 c b a g 9 f m o 10 h y f d i h f u d e s m s l k 9 k m d j q l i a c d g a b 13 i 12 e a c p c l c f i v d f q d 7 8 f a a c f 16 h l b e e f n h r t y z m b 8 5 z 6 5 4 e 4 c h 8 o l l e h r g c e l u d o v j k r t u l 4 4 4 4 8 8 c e 9 f h a d d 8 6 e b d 8 9 h 6 6 8 8 d 8 c c 6 d d a h a b a f 9 6 8 6 b b m 8 a 9 b e c d 8 8 6 5 7 d 7 b 6 7 e d g 9 b 9 c 8 8 9 9 a c c b c h a k d 4 3 3 9 7 5 9 5 8 c 4 4 5 4 8 4 4 6 6 7 9 7 4 4 4 5 7 5 9 6 5 6 5 9 8 6 6 6 5 4 4 3 4 5 5 6 6 4 6 7 4 8 4 6 5 7 4 7 5 6 6 6 7 6 7 7 5 5 5 6 6 8 5 8 7 5 4 5 5 5 5 5 5 6 6 4 5 3 4 6 4 5 4 5 4 8 7 6 5 4 p 5 4 9 5 4 5 4 5 5 6 e 6 9 6 5 7 6 6 7 6 6 5 8 7 5 5 5 4 5 5 5 5 5 4 5 5 5 6 5 5 6 6 6 6 8 6 8 8 7 5 5 4 3 4 5 b 5 4 4 4 4 5 4 4 3 5 5 5 7 3 5 4 4 4 8 4 4 8 5 f e 6 9 b 8 c 9 c 8 b 7 9 a 6 a 8 a 9 5 9 9 n e w a t f g b 9 7 c 8 a c 8 5 6 7 5 c 7 b d b 7 7 9 7 6 9 6 6 6 6 5 6 5 a a a 8 8 5 9 8 3 4 7 6 8 a 6 7 d 9 5 6 6 5 5 6 6 5 7 9 4 5 r c x i u 11 x w p n 7 6 8 5 j f d h a j v k 10 f b e c 7 l 5 9 j b a g i c 14 e a m w g e l l o c m b j g l e k f a d e i e 9 f 9 g 7 p l k 9 15 c r k k l 8 e e r c y n g l g i g a g e e i 8 h v g a b p k f 18 q c d 7 d w q b s d d r c h m f d h p d g l d d c 7 h u h k d j r c a w g l y d a e 9 7 7 g c c g y d h 9 s i d i l 7 8 9 j j a b g f f m b n p l j 7 8 e k l c e q c d d j p k 5 e i c e q g l n a b f z m d t b c x g h k c l 2 b a n e l i e g p f 13 v 14 l d q b l p x q k e g h e h c e 7 e 7 8 g b e 7 e 8 h 8 j x f j v h d m q e l 4 9 a b 7 9 a f e d e k 6 a 9 e b h e a c k f 9 b 6 8 b 9 a u l 8 e b a d c c 7 9 a 7 e g 7 f c 8 j 9 e a b 8 a e b 9 c 9 k a d d a 9 8 8 k a 8 7 6 7 9 8 6 b 9 9 b c g e a 8 7 l 4 a 5 6 8 a b 6 8 6 8 7 6 7 8 b 8 8 6 5 6 7 7 6 4 5 6 9 9 7 8 8 4 8 6 c 9 a 7 a 9 4 3 6 3 7 9 7 6 6 4 9 6 8 f 7 8 g b 7 7 7 k c 4 d b h b e g g c h q e g a m h m g f f d b b g d i a d h 9 b l 7 i q i 9 d n i o j k e a 1c k s g a s n d e i g z c j l k f h l j 11 j i h z 4 5 a 7 8 h a o d b 12 n 8 f i v d b a 9 i j c f c g c m c d e g b y p f 5 l n t a 7 f q 10 m b h 12 t s m 9 o e d b j 1b y x h 1o y o k c b j u 8 x c 11 v m r n i i b o b 7 a 9 c d 5 c 7 9 7 5 a 9 d 8 7 9 6 6 c 5 5 5 a 9 8 7 9 6 6 7 6 6 f c f f 6 8 8 8 9 e n 4 3 3 4 3 4 4 3 4 5 4 5 8 5 9 5 5 6 5 5 6 9 8 8 7 6 a a 9 6 6 5 5 6 7 8 8 6 8 7 8 7 9 8 8 7 6 8 7 a b 5 6 7 7 8 7 a 9 m 3 3 4 4 3 5 3 5 4 5 5 7 7 7 d 6 9 8 9 j 7 9 7 7 7 9 9 9 7 8 7 6 8 7 9 7 b 5 7 5 8 8 9 8 8 b a g e 4 4 4 4 3 4 3 5 5 4 4 4 4 4 5 4 5 5 4 5 3 o 4 5 g a c a d h u 4 5 5 6 4 5 6 4 5 5 4 5 6 3 5 4 4 5 3 8 4 3 5 5 3 5 5 4 4 4 q 9 9 a 7 9 a 9 a 5 7 9 5 6 7 5 8 6 9 6 5 7 4 9 8 7 8 7 6 4 a 7 4 9 7 8 b 7 4 7 4 8 9 6 5 8 5 9 5 7 9 6 6 5 7 n 3 4 3 5 6 7 5 9 5 7 6 6 8 7 6 5 5 4 4 5 6 5 7 4 4 7 5 8 5 5 5 j 5 9 5 9 5 8 6 9 5 7 5 5 5 5 2 5 4 5 5 5 a 5 a 5 6 5 7 6 4 6 2 6 5 6 5 5 4 5 5 6 6 5 8 5 6 o 4 3 5 4 4 5 6 7 4 4 3 4 4 3 6 5 6 5 5 4 2 5 4 6 4 6 3 3 3 3 3 5 2 4 4 3 4 3 4 6 3 3 4 6 6 b 4 5 6 6 4 4 5 3 5 5 4 6 8 9 8 4 6 7 3 4 5 8 7 5 7 8 7 6 6 4 3 5 5 6 6 5 4 7 6 5 5 5 6 5 7 3 4 4 5 t b a v a b i g g 11 b n t n g t d h q 18 s l g f z k 1d o m 11 q m t j h 11 12 n k w l o h a a g g h 9 a 1o v 18 f c g n 13 n 11 s x j d r c i c j c e o d r t 1n g e 1d c h e k m 1j m 15 j v 9 9 f q r e b d a f h 9 y w n 9 a q i b l m j j 14 c c q h k o o k o l p c d e c i e b v i f f a r a n e i 1j y i u d 10 l f 8 e y m w c r m k q b 1e h x s m s c g b f 9 7 c d 9 8 a 9 8 e b c 8 f e b c d 8 7 8 d g c 9 p 5 5 5 4 4 a 5 5 5 4 5 4 5 9 3 a 3 7 3 3 7 4 5 4 5 3 6 6 5 5 8 8 6 5 3 5 4 a 4 8 a b b 5 6 6 a 9 5 d 4 m 2 4 5 6 8 i 5 8 6 7 6 6 7 4 7 a 6 a 5 5 3 3 9 9 3 5 3 4 2 3 8 6 5 5 4 4 4 3 4 6 5 4 6 3 4 6 4 5 5 4 4 p 4 5 c 4 3 3 5 4 5 a 3 5 5 3 3 4 3 5 4 4 3 6 6 3 6 6 4 6 9 6 7 4 6 4 6 5 8 6 7 6 9 9 9 w 6 7 g 6 5 j 4 8 7 5 a 5 4 8 8 6 6 5 6 c 4 d 8 d 9 a i v 9 8 7 9 a 9 a d b 9 a e d 7 9 a 7 a 6 7 9 g c b 8 b e n 3 5 5 6 7 5 6 9 8 8 5 6 9 c 7 9 7 a 1y n 2 2 3 3 4 3 4 4 4 5 5 3 3 4 5 3 3 3 3 2 2 3 5 5 2 4 3 2 4 1c 3 3 3 3 3 5 5 3 4 3 3 5 5 5 4 4 5 6 4 3 9 5 4 4 a o 5 5 5 5 4 3 2 4 5 2 4 6 5 3 5 5 4 4 4 3 3 3 3 4 4 2 3 4 4 4 3 5 3 3 5 4 5 5 6 u c 8 9 b 7 7 9 8 6 8 6 9 7 8 5 6 5 a 6 f 7 7 8 6 9 a c 9 a a n 4 3 3 3 3 4 4 4 3 4 3 2 5 4 4 5 4 5 4 5 3 4 4 4 3 9 4 6 5 6 5 4 4 4 4 4 7 4 4 6 3 7 5 4 6 4 7 5 6 n 3 4 3 3 4 3 4 4 4 4 5 4 7 4 3 5 6 6 5 4 3 4 6 4 3 6 4 6 6 3 3 3 3 5 5 a e 9 f o 3 4 3 3 4 3 4 4 6 5 4 5 4 4 6 4 4 5 4 3 3 2 4 6 4 6 4 5 5 5 3 4 5 5 5 2 4 4 9 4 6 3 4 4 i c 3 4 5 3 3 4 3 2 3 3 3 3 2 3 2 4 3 4 3 4 3 3 5 4 3 3 3 3 3 2 4 4 4 3 3 6 4 3 4 3 4 n 5 4 4 5 4 4 5 3 4 3 4 4 4 4 3 3 4 4 5 3 4 5 4 5 3 4 5 i e 4 4 4 6 7 5 6 5 4 3 3 4 4 4 4 4 6 9 n 7 6 6 2 6 5 4 3 3 5 5 7 7 5 5 6 6 4 2 4 4 4 6 5 9 3 6 9 5 8 7 5 8 4 6 o 3 4 4 4 9 5 6 4 6 4 2 5 4 4 4 4 4 4 4 7 6 5 4 a o 4 3 3 4 3 7 a a f g 3 4 4 3 3 5 2 5 5 4 d d 4 2 5 4 3 5 4 3 4 3 3 3 3 4 2 5 o 3 4 4 4 3 7 3 5 3 3 5 5 3 4 5 4 6 5 p 5 3 3 4 5 5 4 3 3 4 3 3 3 4 3 7 5 5 5 5 5 4 6 4 4 m 2 3 4 4 6 3 6 6 4 5 4 6 4 c 9 6 7 7 5 6 7 c 5 5 4 5 5 3 3 o 4 3 5 5 5 5 4 3 4 4 4 2 5 4 3 b 4 7 e d 3 4 4 3 4 3 5 5 4 4 4 9 b 4 n 3 4 3 4 3 3 5 3 3 5 3 4 4 5 3 4 5 5 6 2 m 4 4 6 6 5 5 4 5 4 5 o 5 3 4 3 4 4 3 o 2 4 6 5 9 5 5 o 4 4 3 4 4 3 3 3 3 4 3 3 4 5 4 3 3 6 p 5 6 9 5 y 6 3 b i h b k q 5 4 5 4 a 8 8 o 3 4 3 4 5 5 5 7 4 6 m 3 6 9 9 6 6 6 4 5 4 o 4 4 5 6 4 6 7 m 5 d p 5 5 5 4 4 5 4 3 r 6 5 7 5 o 7 6 d r 6 7 4 7 4 5 q 4 a p 5 5 5 6 4 r a d p 7 6 6 6 p 3 5 7 p 4 6 8 7 q 3 3 7 b a',
  ORPH = [4, 10, 22, 23, 24, 26, 27, 32, 33, 37, 38, 45, 47, 53, 60, 64, 65, 80, 82, 86, 91];
const dec = (s: string) => {
  let t = 0;
  return s.split(' ').map(x => (t += parseInt(x, 36)));
};
const PG = dec(PSTR),
  RB = dec(RSTR),
  HZ = RB.filter((_, i) => i % 4 === 0),
  JZ = RB.filter((_, i) => i % 8 === 0);
const NAMEFIX: Record<number, string> = { 34: 'سبأ', 42: 'الشورى', 78: 'النبأ' };
/* تُملأ مرة في build() بعد تحميل المصحف، وقبلها غير معرّفة: ready() تقول ذلك */
let N = 0,
  LP!: Float64Array,
  TP!: Float64Array,
  XS!: Float64Array,
  XE!: Float64Array,
  SS!: number[];
/* ---------- المقادير: موضع كل آية بالأسطر من تخطيط المصحف المطبوع ---------- */
function build() {
  const d = Q.data!;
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
/** ترتيب آخر عنصر في A لا يزيد على k */
const bs = (A: ArrayLike<number>, k: number) => {
  let lo = 0,
    hi = A.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (A[m] <= k) lo = m;
    else hi = m - 1;
  }
  return lo;
};
const pageOf = (k: number) => bs(PG, k) + 1,
  hizbOf = (k: number) => bs(HZ, k) + 1,
  juzOf = (k: number) => bs(JZ, k) + 1,
  rubOf = (k: number) => bs(RB, k) + 1,
  surahOf = (k: number) => bs(SS, k) + 1;
const pStart = (p: number) => PG[p - 1],
  pEnd = (p: number) => (p < 604 ? PG[p] - 1 : N - 1);
const hizbR = (h: number): Rng => [HZ[h - 1], h < 60 ? HZ[h] - 1 : N - 1],
  juzR = (j: number): Rng => [JZ[j - 1], j < 30 ? JZ[j] - 1 : N - 1],
  surahR = (s: number): Rng => [SS[s - 1], s < 114 ? SS[s] - 1 : N - 1],
  pageR = (p: number): Rng => [pStart(p), pEnd(p)],
  rubR = (r: number): Rng => [RB[r - 1], r < 240 ? RB[r] - 1 : N - 1];
const lines = (a: number, b: number) => LP[b + 1] - LP[a],
  pages = (a: number, b: number) => (LP[b + 1] - LP[a]) / 15,
  tpages = (a: number, b: number) => (TP[b + 1] - TP[a]) / 15;
const isPS = (k: number) => PG[bs(PG, k)] === k,
  isPE = (k: number) => k === N - 1 || isPS(k + 1);
const sname = (s: number) => NAMEFIX[s] || Q.surahName(s);
const sa = (k: number) => {
  const s = surahOf(k);
  return { s, a: k - SS[s - 1] + 1 };
};
const cntAyah = (s: number) => (s < 114 ? SS[s] : N) - SS[s - 1];
/* ---------- الأرقام والكتابة ---------- */
const D = (n: number, st?: PosStyle) => (st && st.digits === 'en' ? String(n) : QAR(n));
function num(s: string, n: number, st?: PosStyle) {
  const x = D(n, st);
  return !st || !st.pos || st.pos === 'space' ? s + ' ' + x : st.pos === 'paren' ? s + ' (' + x + ')' : s + x;
}
/* من/إلى كما يكتبها المعلّم: السورة الكاملة باسمها، وداخل السورة الواحدة بالأرقام */
function rangeTxt(a: number, b: number, st?: PosStyle): [string, string] {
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
const pageLine = (g: number) =>
  g < 8
    ? { p: 1, l: g + 1 }
    : g < 16
      ? { p: 2, l: g - 7 }
      : { p: 3 + Math.floor((g - 16) / 15), l: ((g - 16) % 15) + 1 };
const where = (a: number, b: number) => ({
  from: pageLine(Math.floor(XS[a] + 1e-9)),
  to: pageLine(Math.max(Math.floor(XS[a] + 1e-9), Math.ceil(XE[b] - 1e-9) - 1))
});
function locTxt(a: number, b: number) {
  const { from: s, to: e } = where(a, b);
  if (s.p === e.p)
    return (
      'الصفحة ' + QAR(s.p) + (s.l === e.l ? ' السطر ' + QAR(s.l) : ' من السطر ' + QAR(s.l) + ' إلى السطر ' + QAR(e.l))
    );
  return 'من الصفحة ' + QAR(s.p) + ' السطر ' + QAR(s.l) + ' إلى الصفحة ' + QAR(e.p) + ' السطر ' + QAR(e.l);
}
/* مقدار مقروء: «صفحتان ونصف تقريبًا» */
function amountTxt(a: number, b: number, unit?: string) {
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
/** بداية الدرس: ٢ أول سورة، ١ أول ربع، ٠ أول صفحة، -١ داخل الصفحة */
const startKind = (k: number) => (sa(k).a === 1 ? 2 : RB[bs(RB, k)] === k ? 1 : isPS(k) ? 0 : -1);
/** نهاية الدرس عند k: ٠ آخر سورة، ١ آخر ربع، ٢ آخر صفحة، ٣ داخل الصفحة */
const endKind = (k: number) =>
  k >= N - 1 || SS[bs(SS, k + 1)] === k + 1 ? 0 : RB[bs(RB, k + 1)] === k + 1 ? 1 : isPE(k) ? 2 : 3;
/** الوحدة التي فيها الآية k: [أولها، آخرها] */
const unitR = (u: string, k: number) =>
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
function unitName(u: string, k: number) {
  if (u === 'hizb') return 'الحزب ' + QAR(hizbOf(k));
  if (u === 'juz') return 'الجزء ' + QAR(juzOf(k));
  if (u === 'page') return 'الصفحة ' + QAR(pageOf(k));
  if (u === 'rub') {
    const r = rubOf(k);
    return RUBN[(r - 1) % 4] + ' من الحزب ' + QAR(Math.ceil(r / 4));
  }
  return 'سورة ' + sname(surahOf(k));
}

export {
  init,
  rangeTxt,
  locTxt,
  amountTxt,
  unitName,
  PG,
  N,
  ready,
  bs,
  pageOf,
  pStart,
  hizbR,
  lines,
  isPS,
  sname,
  sa,
  cntAyah,
  D,
  where,
  startKind,
  endKind,
  unitR,
  RB,
  HZ,
  JZ,
  LP,
  SS,
  hizbOf,
  juzOf,
  rubOf,
  surahOf,
  juzR,
  surahR,
  pageR,
  rubR,
  pages,
  tpages,
  isPE
};
