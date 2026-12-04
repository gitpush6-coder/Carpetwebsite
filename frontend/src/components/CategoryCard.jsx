import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import CatalogImage from './CatalogImage';
import './CategoryCard.css';

const CategoryCard = ({ category, filterParam = 'category' }) => {
  const searchParams = new URLSearchParams({ [filterParam]: category.slug });

  return (
    <Link
      to={`/products?${searchParams.toString()}`}
      className="category-card"
      title={`Explore ${category.name}`}
    >
      <div className="category-image-wrap">
        {category.image ? (
          <CatalogImage
            src={category.image}
            alt={category.name}
            className="category-bg-img"
          />
        ) : (
          <div className="category-bg-img category-image-placeholder" aria-hidden="true" />
        )}
        <div className="category-gradient-overlay"></div>
      </div>

      <div className="category-content">
        <span className="category-count">
          {category.itemCount || `${category.productCount || 0} Designs`}
        </span>
        <h3 className="category-title">{category.name}</h3>
        <p className="category-description">{category.description}</p>
        <span className="category-cta">
          Explore Collection <ArrowUpRight size={16} className="cta-icon" />
        </span>
      </div>
    </Link>
  );
};

export default CategoryCard;
