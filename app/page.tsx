import Link from "next/link";
import { CardImage } from "@/components/CardImage";
import { jsonLdHtml, localBusinessLd, pageMeta } from "@/lib/seo";
import { ReviewsRail } from "@/components/ReviewsRail";
import { SiteImage } from "@/components/SiteImage";
import { categoryHref, priceLabel } from "@/lib/catalog";
import { disciplineHref, disciplines } from "@/lib/disciplines";
import { site } from "@/lib/site";
import { SALE_CATEGORY, rasprodazhaCards } from "@/lib/rasprodazha";
import { formatYandexRating, loadYandexReviews, reviewsLabel, yandexReviewsUrl } from "@/lib/reviews";

export const metadata = pageMeta({
  path: "/",
  title: "Товары для ушу в Москве — мечи, обувь Feiyue, ифу | Martial Store",
  description:
    "Магазин инвентаря для ушу и кунгфу: мечи, традиционное оружие, обувь Feiyue, ифу, экипировка для саньда. Шоурум в Москве, доставка СДЭК по России.",
});

export default async function HomePage() {
  const { reviews, total, rating } = await loadYandexReviews();
  const sale = rasprodazhaCards();
  const websiteLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: site.name,
    url: "https://martial-store.ru/",
    potentialAction: {
      "@type": "SearchAction",
      target: "https://martial-store.ru/search?q={search_term_string}",
      "query-input": "required name=search_term_string",
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(localBusinessLd()) }} />
      <section className="section advantages" id="advantages">
        <div className="wrap">
          <h1>Интернет-магазин инвентаря для ушу</h1>
          <p className="advantages-sub">Преимущества работы с нами</p>
          <ul className="advantages-list">
            <li>Всё в наличии на складе</li>
            <li>Работаем по безналу</li>
            <li>Работаем с тендерами и гос. заказами</li>
            <li>Оффлайн шоурум — ждём вас</li>
            <li>Поможем подобрать экипировку</li>
            <li>Пошив на заказ</li>
            <li>Гарантия, обмен и возврат</li>
            <li>Мечи с сертификацией</li>
            <li>Высокое качество товара</li>
            <li>Оригинальная продукция</li>
          </ul>
        </div>
      </section>

      {sale.length > 0 ? (
      <section className="section sale" id="rasprodazha">
        <div className="wrap">
          <div className="sale-head">
            <h2>Распродажа</h2>
            <Link href={categoryHref(SALE_CATEGORY)}>Смотреть все</Link>
          </div>
            <div className="grid">
              {sale.map((card) => (
                <Link key={card.path} href={card.path} className="card">
                  <span className="card-media">
                    <CardImage src={card.image} alt={card.title} />
                  </span>
                  <div>
                    <small>{card.categories.join(" · ")}</small>
                    <strong>{card.title}</strong>
                    <span>{priceLabel(card.price)}</span>
                  </div>
                </Link>
              ))}
            </div>
        </div>
      </section>
      ) : null}

      <section className="section disciplines-section">
        <div className="wrap">
          <div className="disciplines">
            {disciplines.map((discipline, index) => (
              <Link key={discipline.slug} className="discipline" href={disciplineHref(discipline.slug)}>
                <SiteImage
                  src={discipline.image}
                  alt={discipline.title}
                  width={800}
                  height={800}
                  sizes="(max-width: 700px) 92vw, 30vw"
                  priority={index === 0}
                />
                <span>{discipline.title}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section reviews" id="reviews">
        <div className="wrap">
          <h2>Отзывы</h2>
          <p className="reviews-lead">
            <a href={yandexReviewsUrl} target="_blank" rel="noreferrer">
              {"Яндекс Карты"}
              {typeof rating === "number" ? (
                <>
                  {" · "}
                  <span aria-label={`Оценка ${formatYandexRating(rating)} из 5`}>{formatYandexRating(rating)}</span>
                </>
              ) : null}
              {` · ${total} ${reviewsLabel(total)}`}
            </a>
          </p>
          <ReviewsRail>
            {reviews.map((review) => (
              <article key={review.id ?? `${review.name}-${review.date}`} className="review-card">
                <div className="review-top">
                  <span className="review-stars" aria-label={`Оценка ${review.rating} из 5`}>
                    {"★★★★★".slice(0, review.rating)}
                    <span>{"★★★★★".slice(review.rating)}</span>
                  </span>
                  <span className="review-source">{review.source}</span>
                </div>
                <p>{review.text}</p>
                <footer>
                  <strong>{review.name}</strong>
                  <span>{review.date}</span>
                </footer>
              </article>
            ))}
          </ReviewsRail>
        </div>
      </section>
    </>
  );
}
