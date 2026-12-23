import { Component, ElementRef, inject, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Product } from '../../../core/models/product.model';
import { Comment } from '../../../core/models/comment.model';
import { ProductService } from '../../../core/services/product.service';
import { CommentService } from '../../../core/services/comment.service';
import { CartService } from '../../../core/services/cart.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { NotificationService } from '../../../core/services/notification.service';
import { TelegramService } from '../../../core/services/telegram.service';
import { NavIconComponent } from '../../../layout/nav-icon/nav-icon.component';
import { ErrorStateComponent } from '../../../shared/components/error-state/error-state.component';
import { StarRatingComponent } from '../../../shared/components/star-rating/star-rating.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ImageUrlPipe } from '../../../shared/pipes/image-url.pipe';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    StarRatingComponent,
    EmptyStateComponent,
    ErrorStateComponent,
    NavIconComponent,
    ImageUrlPipe
  ],
  templateUrl: './product-detail.component.html',
  styleUrl: './product-detail.component.css'
})
export class ProductDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private productService = inject(ProductService);
  private commentService = inject(CommentService);
  cartService = inject(CartService);
  private router = inject(Router);
  tg = inject(TelegramService);
  public authState = inject(AuthStateService);
  private notification = inject(NotificationService);

  private readonly COMMENTS_PAGE_SIZE = 10;

  product: Product | null = null;
  comments: Comment[] = [];
  averageRating: number = 0;
  isLoading = true;
  notFound = false;
  isLoadingComments = false;
  hasCommentsError = false;
  private productId = 0;

  @ViewChild('reviews') private reviews?: ElementRef<HTMLElement>;

  // Comments pagination
  commentsPageNumber = 1;
  totalCommentsCount = 0;
  isLoadingMoreComments = false;

  selectedQuantity = 1;
  isAddingToCart = false;

  get addToCartBtnText(): string {
    return this.isAddingToCart ? "Qo'shilmoqda..." : "Savatga qo'shish";
  }

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const idStr = params.get('id');
      if (idStr) {
        const id = parseInt(idStr, 10);
        this.loadProduct(id);
      }
    });
  }

  loadProduct(id: number): void {
    this.productId = id;
    this.isLoading = true;
    this.notFound = false;
    this.productService.getById(id).subscribe({
      next: (product) => {
        this.product = product;
        this.isLoading = false;
        if (!product) {
          this.notFound = true;
          return;
        }
        this.loadComments(id);
        this.loadAverageRating(id);
      },
      error: (err) => {
        this.product = null;
        this.notFound = err?.status === 404;
        this.isLoading = false;
      }
    });
  }

  retryLoad(): void {
    this.loadProduct(this.productId);
  }

  goToCatalog(): void {
    this.router.navigate(['/products']);
  }

  scrollToComments(event: Event): void {
    event.preventDefault();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.reviews?.nativeElement.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  canDeleteComment(comment: Comment): boolean {
    return this.authState.hasAnyRole(['SuperAdmin', 'CompanyAdmin', 'BranchManager'])
      || this.authState.isAdminMode()
      || comment.userId === this.authState.currentCustomerId();
  }

  loadComments(productId: number): void {
    this.commentsPageNumber = 1;
    this.isLoadingComments = true;
    this.hasCommentsError = false;
    this.commentService.getByProductIdPaged(productId, {
      pageNumber: this.commentsPageNumber,
      pageSize: this.COMMENTS_PAGE_SIZE
    }).subscribe({
      next: (result) => {
        this.comments = result.items || [];
        this.totalCommentsCount = result.totalCount || 0;
        this.isLoadingComments = false;
      },
      error: (err) => {
        console.error('Load comments error:', err);
        this.comments = [];
        this.totalCommentsCount = 0;
        this.isLoadingComments = false;
        this.hasCommentsError = true;
      }
    });
  }

  loadMoreComments(): void {
    if (!this.product || this.isLoadingMoreComments) return;

    this.isLoadingMoreComments = true;
    this.commentsPageNumber++;

    this.commentService.getByProductIdPaged(this.product.id, {
      pageNumber: this.commentsPageNumber,
      pageSize: this.COMMENTS_PAGE_SIZE
    }).subscribe({
      next: (result) => {
        this.comments = [...this.comments, ...(result.items || [])];
        this.isLoadingMoreComments = false;
      },
      error: () => {
        this.commentsPageNumber--;
        this.isLoadingMoreComments = false;
      }
    });
  }

  get hasMoreComments(): boolean {
    return this.comments.length < this.totalCommentsCount;
  }

  loadAverageRating(productId: number): void {
    this.commentService.getAverageRating(productId).subscribe({
      next: (avg) => (this.averageRating = avg || 0),
      error: () => {}
    });
  }

  addToCart(): void {
    if (!this.product) return;
    this.isAddingToCart = true;
    const customerId = this.authState.currentCustomerId();

    this.cartService.addItem(customerId, this.product.id, this.selectedQuantity).subscribe({
      next: (success) => {
        this.isAddingToCart = false;
        if (success) {
          this.notification.success(`${this.selectedQuantity} ta "${this.product?.name}" savatga qo'shildi!`);
        }
      },
      error: () => {
        this.isAddingToCart = false;
      }
    });
  }

  deleteComment(comment: Comment): void {
    const commentId = comment.id || (comment as any).Id;

    console.log('Deleting comment:', comment, 'ID:', commentId);

    // ID tekshiruvi
    if (!commentId || commentId <= 0) {
      this.notification.error("Sharh ID si noto'g'ri. Sahifani yangilang.");
      console.error('Invalid comment ID:', comment);
      return;
    }

    if (!confirm("Ushbu sharhni o'chirmoqchimisiz?")) return;

    this.commentService.delete(commentId).subscribe({
      next: () => {
        this.notification.success("Sharh o'chirildi.");
        this.comments = this.comments.filter(c => (c.id || (c as any).Id) !== commentId);
        if (this.product) {
          this.loadAverageRating(this.product.id);
        }
      },
      error: (err) => {
        this.notification.error("Sharhni o'chirishda xatolik yuz berdi.");
        console.error('Delete comment error:', err);
      }
    });
  }
}



