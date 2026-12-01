import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { BreadcrumbSegment } from '@trazena/shared';
import { AtralumeIcon } from '@osmanjimenez/atralume/icon';

@Component({
  selector: 'trz-page-breadcrumbs',
  standalone: true,
  imports: [RouterLink, AtralumeIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="trz-breadcrumbs" aria-label="Ruta jerárquica">
      <ol class="crumb-list">
        @for (seg of segments(); track seg.id; let last = $last) {
          <li class="crumb-item">
            @if (last) {
              <span class="crumb-current" aria-current="page">{{ seg.label }}</span>
            } @else {
              <a [routerLink]="seg.route" class="crumb-link">{{ seg.label }}</a>
              <atr-icon name="chevron-right" size="small" class="crumb-sep" />
            }
          </li>
        }
      </ol>
    </nav>
  `,
  styles: `
    .trz-breadcrumbs {
      min-width: 0;
      overflow: hidden;
    }

    .crumb-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      gap: 0.15rem;
      overflow: hidden;
    }

    .crumb-item {
      display: inline-flex;
      align-items: center;
      gap: 0.15rem;
      min-width: 0;
      flex-shrink: 1;

      &:last-child {
        flex-shrink: 0;
        max-width: 55%;
      }
    }

    .crumb-link {
      color: var(--trz-text-muted);
      text-decoration: none;
      font-size: 0.8rem;
      padding: 0.14rem 0.28rem;
      border-radius: 4px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 160px;

      &:hover {
        color: var(--trz-text);
        background: var(--trz-bg-hover);
      }
    }

    .crumb-current {
      color: var(--trz-text);
      font-weight: 600;
      font-size: 0.8rem;
      padding: 0.14rem 0.28rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .crumb-sep {
      color: var(--trz-text-subtle);
      flex-shrink: 0;
    }

    @media (max-width: 640px) {
      .crumb-item:not(:last-child):not(:nth-last-child(2)) {
        display: none;
      }

      .crumb-link {
        max-width: 110px;
      }

      .crumb-item:last-child {
        max-width: 65%;
      }
    }
  `,
})
export class PageBreadcrumbsComponent {
  readonly segments = input.required<readonly BreadcrumbSegment[]>();
}
