# actions/

`"use server"` files, one per area. `requireUser()` first (every action is a public endpoint), parse with the Zod schema, call a service or repository, `revalidatePath`. Keep them thin.
