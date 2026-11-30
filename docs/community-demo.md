# Community Groups demo

From the healthspan.report folder in VS Code, start the local development server:

```powershell
npm.cmd run dev -- --webpack --port 3101
```

Open http://localhost:3101/community and select **Open meeting demo**, or go directly to http://localhost:3101/community?demo=1. If your server is already running on port 3000, use that port instead. The demo uses sample accounts and stores activity in the current browser. It does not require signing in or applying any database migrations. Stop the server with Ctrl+C when the demo is over.

1. As Alex, open Healthy Aging, select Join group, and publish a short post.
2. Switch to Jamie using View as, join Healthy Aging, and reply to Alex’s post. Jamie sees a reply and report option on Alex’s post, while Alex sees edit and delete on their own post.
3. Still as Jamie, report Alex’s post and enter a reason.
4. Switch to Sam (moderator), open Moderation, and remove the reported post. Switch back to Jamie to show that the post is gone.
5. Open My groups to show that the membership stays saved when you refresh.

For the signed-in site, review and apply the Community Groups foundation before the discussion migration on staging. A site admin with a saved member profile can create the approved launch groups and is listed as the initial host. Basic member profiles are already available from My profile. Agree on member blocking behavior and complete a two-account check before launch.
