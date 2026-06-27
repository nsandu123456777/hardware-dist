/**
 * Social Media Page
 * Manage social media posts and engage with comments
 */

import { useState } from 'react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  MessageCircle,
  Send,
  Image,
  Link2,
  Clock,
  CheckCircle,
  XCircle,
  RefreshCw,
  Plus,
  ExternalLink,
  Loader2,
  Settings,
  EyeOff,
  Reply,
  Ban,
} from 'lucide-react'
import { SiFacebook, SiInstagram } from 'react-icons/si'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'
import {
  useSocialAccounts,
  useSocialPosts,
  useSocialComments,
  useConnectSocialAccount,
  useCreateSocialPost,
  usePublishSocialPost,
  useSyncComments,
  useReplyToComment,
  useIgnoreComment,
  useMarkCommentAsSpam,
  type SocialMediaAccount,
  type SocialPost,
  type SocialComment,
  type SocialPostStatus,
  type SocialCommentStatus,
} from '@/hooks/api/useSocialMedia'

// ============================================================================
// Status Badges
// ============================================================================

const postStatusConfig: Record<SocialPostStatus, { label: string; className: string; icon: React.ElementType }> = {
  draft: { label: 'Draft', className: 'bg-gray-100 text-gray-700', icon: Clock },
  scheduled: { label: 'Scheduled', className: 'bg-blue-100 text-blue-700', icon: Clock },
  publishing: { label: 'Publishing', className: 'bg-yellow-100 text-yellow-700', icon: RefreshCw },
  published: { label: 'Published', className: 'bg-green-100 text-green-700', icon: CheckCircle },
  failed: { label: 'Failed', className: 'bg-red-100 text-red-700', icon: XCircle },
}

const commentStatusConfig: Record<SocialCommentStatus, { label: string; className: string }> = {
  new: { label: 'New', className: 'bg-blue-100 text-blue-700' },
  responded: { label: 'Responded', className: 'bg-green-100 text-green-700' },
  ignored: { label: 'Ignored', className: 'bg-gray-100 text-gray-700' },
  spam: { label: 'Spam', className: 'bg-red-100 text-red-700' },
}

function PostStatusBadge({ status }: { status: SocialPostStatus }) {
  const config = postStatusConfig[status]
  const Icon = config.icon
  return (
    <Badge variant="outline" className={cn('gap-1', config.className)}>
      <Icon className="h-3 w-3" />
      {config.label}
    </Badge>
  )
}

function CommentStatusBadge({ status }: { status: SocialCommentStatus }) {
  const config = commentStatusConfig[status]
  return (
    <Badge variant="outline" className={config.className}>
      {config.label}
    </Badge>
  )
}

// ============================================================================
// Account Card
// ============================================================================

function AccountCard({ account }: { account: SocialMediaAccount }) {
  const Icon = account.platform === 'facebook' ? SiFacebook : SiInstagram

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <Icon className={cn('h-5 w-5', account.platform === 'facebook' ? 'text-blue-600' : 'text-pink-600')} />
          <CardTitle className="text-base">{account.platformName}</CardTitle>
          {account.isActive ? (
            <Badge variant="outline" className="ml-auto bg-green-100 text-green-700">
              Active
            </Badge>
          ) : (
            <Badge variant="outline" className="ml-auto bg-gray-100 text-gray-700">
              Inactive
            </Badge>
          )}
        </div>
        <CardDescription className="capitalize">{account.platform}</CardDescription>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="flex justify-between text-sm text-muted-foreground">
          <span>{account._count.posts} posts</span>
          <span>{account._count.comments} comments</span>
        </div>
        {account.lastSyncAt && (
          <p className="mt-2 text-xs text-muted-foreground">
            Last synced {formatDistanceToNow(new Date(account.lastSyncAt), { addSuffix: true })}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

// ============================================================================
// Post Card
// ============================================================================

function PostCard({
  post,
  onPublish,
  onSyncComments,
  isPublishing,
  isSyncing,
}: {
  post: SocialPost
  onPublish: () => void
  onSyncComments: () => void
  isPublishing: boolean
  isSyncing: boolean
}) {
  const Icon = post.platform === 'facebook' ? SiFacebook : SiInstagram

  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-start gap-3">
          <Icon className={cn('h-5 w-5 mt-1', post.platform === 'facebook' ? 'text-blue-600' : 'text-pink-600')} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <span className="font-medium text-sm">{post.account.platformName}</span>
              <PostStatusBadge status={post.status} />
              {post.postType !== 'text' && (
                <Badge variant="outline" className="gap-1">
                  {post.postType === 'image' && <Image className="h-3 w-3" />}
                  {post.postType === 'link' && <Link2 className="h-3 w-3" />}
                  {post.postType}
                </Badge>
              )}
            </div>
            <p className="text-sm text-foreground line-clamp-3">{post.content}</p>
            {post.imageUrl && (
              <div className="mt-2">
                <img src={post.imageUrl} alt="Post image" className="rounded-md max-h-40 object-cover" />
              </div>
            )}
            <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
              {post.publishedAt ? (
                <span>Published {formatDistanceToNow(new Date(post.publishedAt), { addSuffix: true })}</span>
              ) : (
                <span>Created {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}</span>
              )}
              {post.status === 'published' && (
                <>
                  <span>{post.likesCount} likes</span>
                  <span>{post.commentsCount} comments</span>
                  <span>{post.sharesCount} shares</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2 mt-3">
              {post.status === 'draft' && (
                <Button size="sm" onClick={onPublish} disabled={isPublishing}>
                  {isPublishing ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Send className="h-4 w-4 mr-1" />}
                  Publish Now
                </Button>
              )}
              {post.status === 'published' && (
                <>
                  <Button size="sm" variant="outline" onClick={onSyncComments} disabled={isSyncing}>
                    {isSyncing ? (
                      <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4 mr-1" />
                    )}
                    Sync Comments
                  </Button>
                  {post.platformPermalink && (
                    <Button size="sm" variant="ghost" asChild>
                      <a href={post.platformPermalink} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4 mr-1" />
                        View on Facebook
                      </a>
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================================
// Comment Card
// ============================================================================

function CommentCard({
  comment,
  onReply,
  onIgnore,
  onMarkSpam,
  isReplying,
}: {
  comment: SocialComment
  onReply: (content: string) => void
  onIgnore: () => void
  onMarkSpam: () => void
  isReplying: boolean
}) {
  const [showReplyInput, setShowReplyInput] = useState(false)
  const [replyContent, setReplyContent] = useState('')

  const handleReply = () => {
    if (replyContent.trim()) {
      onReply(replyContent)
      setReplyContent('')
      setShowReplyInput(false)
    }
  }

  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-start gap-3">
          <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
            <MessageCircle className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-medium text-sm">{comment.authorName}</span>
              <CommentStatusBadge status={comment.status} />
            </div>
            <p className="text-sm text-foreground">{comment.content}</p>
            {comment.post && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-1">On post: "{comment.post.content}"</p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              {formatDistanceToNow(new Date(comment.platformCreatedAt), { addSuffix: true })}
            </p>

            {comment.status === 'responded' && comment.responseContent && (
              <div className="mt-3 p-2 bg-muted rounded-md">
                <p className="text-xs font-medium text-muted-foreground mb-1">Your reply:</p>
                <p className="text-sm">{comment.responseContent}</p>
              </div>
            )}

            {comment.status === 'new' && (
              <div className="flex items-center gap-2 mt-3">
                {!showReplyInput ? (
                  <>
                    <Button size="sm" onClick={() => setShowReplyInput(true)}>
                      <Reply className="h-4 w-4 mr-1" />
                      Reply
                    </Button>
                    <Button size="sm" variant="ghost" onClick={onIgnore}>
                      <EyeOff className="h-4 w-4 mr-1" />
                      Ignore
                    </Button>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={onMarkSpam}>
                      <Ban className="h-4 w-4 mr-1" />
                      Spam
                    </Button>
                  </>
                ) : (
                  <div className="w-full space-y-2">
                    <Textarea
                      placeholder="Write your reply..."
                      value={replyContent}
                      onChange={(e) => setReplyContent(e.target.value)}
                      className="min-h-[80px]"
                    />
                    <div className="flex items-center gap-2">
                      <Button size="sm" onClick={handleReply} disabled={isReplying || !replyContent.trim()}>
                        {isReplying ? (
                          <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4 mr-1" />
                        )}
                        Send Reply
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setShowReplyInput(false)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================================
// Create Post Dialog
// ============================================================================

function CreatePostDialog({
  open,
  onOpenChange,
  accounts,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  accounts: SocialMediaAccount[]
}) {
  const [selectedAccountId, setSelectedAccountId] = useState<string>('')
  const [content, setContent] = useState('')
  const [imageUrl, setImageUrl] = useState('')

  const createPost = useCreateSocialPost()
  const publishPost = usePublishSocialPost()

  const handleCreate = async (publish: boolean) => {
    if (!selectedAccountId || !content.trim()) {
      toast.error('Please select an account and enter content')
      return
    }

    try {
      const post = await createPost.mutateAsync({
        accountId: selectedAccountId,
        content: content.trim(),
        imageUrl: imageUrl.trim() || undefined,
      })

      if (publish) {
        await publishPost.mutateAsync(post.id)
        toast.success('Post published successfully!')
      } else {
        toast.success('Draft saved successfully!')
      }

      setSelectedAccountId('')
      setContent('')
      setImageUrl('')
      onOpenChange(false)
    } catch (_error) {
      toast.error('Failed to create post')
    }
  }

  const isLoading = createPost.isPending || publishPost.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create Social Post</DialogTitle>
          <DialogDescription>
            Create a new post for Facebook. You can save as draft or publish immediately.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Account</label>
            <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a Facebook page..." />
              </SelectTrigger>
              <SelectContent>
                {accounts
                  .filter((a) => a.isActive)
                  .map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      <div className="flex items-center gap-2">
                        <SiFacebook className="h-4 w-4 text-blue-600" />
                        {account.platformName}
                      </div>
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Content</label>
            <Textarea
              placeholder="What's on your mind?"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="min-h-[120px]"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Image URL (optional)</label>
            <Input
              placeholder="https://example.com/image.jpg"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Enter a publicly accessible image URL to include with your post
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
            Cancel
          </Button>
          <Button variant="secondary" onClick={() => handleCreate(false)} disabled={isLoading}>
            {isLoading && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            Save Draft
          </Button>
          <Button onClick={() => handleCreate(true)} disabled={isLoading}>
            {isLoading && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            Publish Now
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ============================================================================
// Connect Account Dialog
// ============================================================================

function ConnectAccountDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [platformId, setPlatformId] = useState('')
  const [platformName, setPlatformName] = useState('')
  const [accessToken, setAccessToken] = useState('')

  const connectAccount = useConnectSocialAccount()

  const handleConnect = async () => {
    if (!platformId.trim() || !platformName.trim() || !accessToken.trim()) {
      toast.error('Please fill in all fields')
      return
    }

    try {
      await connectAccount.mutateAsync({
        platform: 'facebook',
        platformId: platformId.trim(),
        platformName: platformName.trim(),
        accessToken: accessToken.trim(),
      })

      toast.success('Facebook page connected successfully!')
      setPlatformId('')
      setPlatformName('')
      setAccessToken('')
      onOpenChange(false)
    } catch (_error) {
      toast.error('Failed to connect account')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Connect Facebook Page</DialogTitle>
          <DialogDescription>Enter your Facebook Page ID and Access Token to connect your page.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Page ID</label>
            <Input placeholder="123456789" value={platformId} onChange={(e) => setPlatformId(e.target.value)} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Page Name</label>
            <Input
              placeholder="My Business Page"
              value={platformName}
              onChange={(e) => setPlatformName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Page Access Token</label>
            <Textarea
              placeholder="EAABs..."
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              className="min-h-[100px] font-mono text-xs"
            />
            <p className="text-xs text-muted-foreground">
              Get this from the Facebook Developer Portal or Graph API Explorer
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={connectAccount.isPending}>
            Cancel
          </Button>
          <Button onClick={handleConnect} disabled={connectAccount.isPending}>
            {connectAccount.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            Connect Page
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ============================================================================
// Main Page
// ============================================================================

export default function SocialPage() {
  const [createPostOpen, setCreatePostOpen] = useState(false)
  const [connectAccountOpen, setConnectAccountOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('posts')
  const [publishingPostId, setPublishingPostId] = useState<string | null>(null)
  const [syncingPostId, setSyncingPostId] = useState<string | null>(null)
  const [replyingCommentId, setReplyingCommentId] = useState<string | null>(null)

  const { data: accounts = [], isLoading: accountsLoading } = useSocialAccounts()
  const { data: postsData, isLoading: postsLoading } = useSocialPosts()
  const { data: commentsData, isLoading: commentsLoading } = useSocialComments({ status: 'new' })

  const publishPost = usePublishSocialPost()
  const syncComments = useSyncComments()
  const replyToComment = useReplyToComment()
  const ignoreComment = useIgnoreComment()
  const markSpam = useMarkCommentAsSpam()

  const posts = postsData?.data || []
  const comments = commentsData?.data || []
  const hasAccounts = accounts.length > 0

  const handlePublish = async (postId: string) => {
    setPublishingPostId(postId)
    try {
      await publishPost.mutateAsync(postId)
      toast.success('Post published successfully!')
    } catch (_error) {
      toast.error('Failed to publish post')
    } finally {
      setPublishingPostId(null)
    }
  }

  const handleSyncComments = async (postId: string) => {
    setSyncingPostId(postId)
    try {
      const result = await syncComments.mutateAsync(postId)
      toast.success(`Synced ${result.newComments} new comments`)
    } catch (_error) {
      toast.error('Failed to sync comments')
    } finally {
      setSyncingPostId(null)
    }
  }

  const handleReply = async (commentId: string, content: string) => {
    setReplyingCommentId(commentId)
    try {
      await replyToComment.mutateAsync({ commentId, responseContent: content })
      toast.success('Reply sent successfully!')
    } catch (_error) {
      toast.error('Failed to send reply')
    } finally {
      setReplyingCommentId(null)
    }
  }

  const handleIgnore = async (commentId: string) => {
    try {
      await ignoreComment.mutateAsync(commentId)
      toast.success('Comment ignored')
    } catch (_error) {
      toast.error('Failed to ignore comment')
    }
  }

  const handleMarkSpam = async (commentId: string) => {
    try {
      await markSpam.mutateAsync(commentId)
      toast.success('Comment marked as spam')
    } catch (_error) {
      toast.error('Failed to mark as spam')
    }
  }

  return (
    <PageContainer>
      <PageTitle
        title="Social Media"
        description="Manage your social media posts and engage with comments"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setConnectAccountOpen(true)}>
              <Settings className="h-4 w-4 mr-2" />
              Connect Account
            </Button>
            <Button onClick={() => setCreatePostOpen(true)} disabled={!hasAccounts}>
              <Plus className="h-4 w-4 mr-2" />
              Create Post
            </Button>
          </div>
        }
      />

      {/* Connected Accounts */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-3">Connected Accounts</h2>
        {accountsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardContent className="pt-4">
                  <Skeleton className="h-4 w-32 mb-2" />
                  <Skeleton className="h-3 w-24" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : accounts.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <SiFacebook className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-medium mb-2">No accounts connected</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Connect your Facebook page to start posting and engaging with comments
              </p>
              <Button onClick={() => setConnectAccountOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Connect Facebook Page
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {accounts.map((account) => (
              <AccountCard key={account.id} account={account} />
            ))}
          </div>
        )}
      </div>

      {/* Posts and Comments Tabs */}
      {hasAccounts && (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="posts" className="gap-2">
              <Send className="h-4 w-4" />
              Posts
              {posts.length > 0 && <Badge variant="secondary">{posts.length}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="comments" className="gap-2">
              <MessageCircle className="h-4 w-4" />
              Comments
              {comments.length > 0 && <Badge variant="secondary">{comments.length}</Badge>}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="posts">
            {postsLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Card key={i}>
                    <CardContent className="pt-4">
                      <Skeleton className="h-4 w-48 mb-2" />
                      <Skeleton className="h-16 w-full" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : posts.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center">
                  <Send className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="font-medium mb-2">No posts yet</h3>
                  <p className="text-sm text-muted-foreground mb-4">Create your first social media post</p>
                  <Button onClick={() => setCreatePostOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Post
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onPublish={() => handlePublish(post.id)}
                    onSyncComments={() => handleSyncComments(post.id)}
                    isPublishing={publishingPostId === post.id}
                    isSyncing={syncingPostId === post.id}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="comments">
            {commentsLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Card key={i}>
                    <CardContent className="pt-4">
                      <Skeleton className="h-4 w-32 mb-2" />
                      <Skeleton className="h-12 w-full" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : comments.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center">
                  <MessageCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="font-medium mb-2">No new comments</h3>
                  <p className="text-sm text-muted-foreground">Comments on your posts will appear here</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {comments.map((comment) => (
                  <CommentCard
                    key={comment.id}
                    comment={comment}
                    onReply={(content) => handleReply(comment.id, content)}
                    onIgnore={() => handleIgnore(comment.id)}
                    onMarkSpam={() => handleMarkSpam(comment.id)}
                    isReplying={replyingCommentId === comment.id}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      {/* Dialogs */}
      <CreatePostDialog open={createPostOpen} onOpenChange={setCreatePostOpen} accounts={accounts} />
      <ConnectAccountDialog open={connectAccountOpen} onOpenChange={setConnectAccountOpen} />
    </PageContainer>
  )
}
