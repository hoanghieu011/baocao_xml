import { Component, OnInit } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { NgScrollbar } from 'ngx-scrollbar';
import { CommonModule } from '@angular/common';
import { IconDirective } from '@coreui/icons-angular';
import {
  ContainerComponent,
  ShadowOnScrollDirective,
  SidebarBrandComponent,
  SidebarComponent,
  SidebarFooterComponent,
  SidebarHeaderComponent,
  SidebarNavComponent,
  SidebarToggleDirective,
  SidebarTogglerDirective
} from '@coreui/angular';

import { DefaultFooterComponent, DefaultHeaderComponent } from './';
import { navItems, navItems1, INavDataExtended } from './_nav';
import { HttpErrorResponse } from '@angular/common/http';

import { TranslateService } from '@ngx-translate/core';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-dashboard',
  templateUrl: './default-layout.component.html',
  styleUrls: ['./default-layout.component.scss'],
  standalone: true,
  imports: [
    SidebarComponent,
    SidebarHeaderComponent,
    SidebarBrandComponent,
    RouterLink,
    IconDirective,
    NgScrollbar,
    SidebarNavComponent,
    SidebarFooterComponent,
    SidebarToggleDirective,
    SidebarTogglerDirective,
    DefaultHeaderComponent,
    ShadowOnScrollDirective,
    ContainerComponent,
    RouterOutlet,
    DefaultFooterComponent,
    CommonModule
  ]
})
export class DefaultLayoutComponent implements OnInit {
  public navItems_g: INavDataExtended[] = []
  public navItems: INavDataExtended[] = [];
  public navItems1 = navItems1;
  private notificationCount: number = 0;

  constructor(private router: Router, private authService: AuthService, private translate: TranslateService) {
    this.navItems_g = this.filterNavItemsByRole();
    this.translate.setDefaultLang('vi');
    const savedLang = localStorage.getItem('language') || 'vi';
    this.translate.use(savedLang);

    this.loadNavItems();

    this.translate.onLangChange.subscribe(() => {
      this.loadNavItems();
    });
  }
  loadNavItems() {
    this.navItems = this.navItems_g.map(item => ({
      ...item,
      name: item.translationKey ? this.translate.instant(item.translationKey) : item.name
    }));
    this.navItems1 = navItems1.map(item => ({
      ...item,
      name: item.translationKey ? this.translate.instant(item.translationKey) : item.name
    }));
  }

  private filterNavItemsByRole(): INavDataExtended[] {
    const result: INavDataExtended[] = [];
    for (const item of navItems) {
      const parentAllowed = item.roles?.some(
        role => role === 'all' || this.authService.hasRole(role)
      );
      if (!parentAllowed) {
        continue;
      }

      if (item.children && item.children.length > 0) {
        const visibleChildren = item.children
          .filter(child =>
            child.roles?.some(role => role === 'all' || this.authService.hasRole(role))
          )
          .map(child => ({ ...child }));

        if (visibleChildren.length === 0) {
          continue;
        }
        result.push({ ...item, children: visibleChildren });
      } else {
        result.push({ ...item });
      }
    }
    return result;
  }

  ngOnInit() {
    
  }

  onScrollbarUpdate($event: any) {
  }

  logout() {
    this.authService.loggedIn = false;
    localStorage.removeItem('token');
    localStorage.removeItem('ma_nv')
    localStorage.removeItem('password')
    this.router.navigate(['/login']);
    // window.location.reload()
  }
}
