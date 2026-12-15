import React, { memo } from 'react';

const Card = memo(
  ({
    title,
    subtitle,
    headerAction,
    children,
    style,
    className = '',
    contentStyle,
    ...rest
  }) => {
    const rootClass = className ? `db-card ${className}` : 'db-card';

    return (
      <div className={rootClass} style={style} {...rest}>
        {(title || subtitle || headerAction) && (
          <div className="db-card-header">
            <div>
              {title && (
                <h3 className="db-card-title" style={{ margin: 0 }}>
                  {title}
                </h3>
              )}
              {subtitle && <p className="db-card-subtitle">{subtitle}</p>}
            </div>

            {headerAction && (
              <div className="db-card-actions">{headerAction}</div>
            )}
          </div>
        )}

        <div className="db-card-body" style={contentStyle}>
          {children}
        </div>
      </div>
    );
  }
);

Card.displayName = 'Card';

export default Card;
