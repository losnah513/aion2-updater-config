.class final Linfo/kinojo/alert/Tap;
.super Ljava/lang/Object;
.implements Ljava/lang/Runnable;

.field private final view:Landroid/view/View;

.method constructor <init>(Landroid/view/View;)V
    .locals 0
    invoke-direct {p0}, Ljava/lang/Object;-><init>()V
    iput-object p1, p0, Linfo/kinojo/alert/Tap;->view:Landroid/view/View;
    return-void
.end method

.method public run()V
    .locals 2
    iget-object v0, p0, Linfo/kinojo/alert/Tap;->view:Landroid/view/View;
    const/4 v1, 0x3
    invoke-virtual {v0, v1}, Landroid/view/View;->performHapticFeedback(I)Z
    return-void
.end method
